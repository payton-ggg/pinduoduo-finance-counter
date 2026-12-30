import { prisma } from "@/lib/prisma";
import { formatGeminiHttpError, getAiKeys } from "@/lib/ai-keys";
import { getExchangeRates } from "@/lib/rates";
import { getShippingRatePerKg } from "@/lib/tariffs";
import { inferProductSection, normalizeSection } from "@/lib/sections";

export interface BatchImageInput {
  index: number;
  base64Image: string;
  note?: string;
}

export interface AnalyzedVariant {
  imageIndex: number;
  label: string;
  priceCNY: number;
  weight: number;
  shippingType: "air" | "sea";
  cropBox: number[];
}

export interface AnalyzedProduct {
  name: string;
  section?: string | null;
  pddSearchQuery: string;
  sellsCount: number;
  imageIndices: number[];
  variants: AnalyzedVariant[];
}

export class AiBatchError extends Error {
  status: number;
  code: string;
  details: string[];

  constructor(
    message: string,
    status = 502,
    code = "PROVIDER_ERROR",
    details: string[] = [],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const GEMINI_BATCH_SCHEMA = {
  type: "OBJECT",
  properties: {
    products: {
      type: "ARRAY",
      description:
        "List of products extracted from the screenshots. Combine multiple screenshots into one product ONLY if the user instructions ask to combine them.",
      items: {
        type: "OBJECT",
        properties: {
          name: {
            type: "STRING",
            description:
              "Clean, attractive marketplace product title in Russian (concise, include brand/style/color).",
          },
          section: {
            type: "STRING",
            enum: [
              "shoes",
              "outerwear",
              "tshirts",
              "sweaters",
              "pants",
              "accessories",
            ],
            description:
              "Product section: 'shoes' (обувь), 'outerwear' (верхняя одежда: куртки/пальто/жилетки/ветровки), 'tshirts' (футболки/майки/поло), 'sweaters' (кофты/худи/свитшоты/свитера/кардиганы/зипки), 'pants' (штаны/джинсы/брюки/шорты), or 'accessories' (аксессуары: сумки/кепки/шапки/ремни/очки/часы/носки).",
          },
          pddSearchQuery: {
            type: "STRING",
            description:
              "Short Chinese search query for finding this product on Pinduoduo.",
          },
          sellsCount: {
            type: "INTEGER",
            description: "Units sold if visible on screenshot, otherwise 0.",
          },
          imageIndices: {
            type: "ARRAY",
            items: { type: "INTEGER" },
            description:
              "1-based indices of the input screenshots belonging to this product.",
          },
          variants: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                imageIndex: {
                  type: "INTEGER",
                  description:
                    "1-based index of the screenshot this variant comes from.",
                },
                label: {
                  type: "STRING",
                  description:
                    "Short Russian label for this variant (e.g. 'Худи', 'Штаны', 'Основной').",
                },
                priceCNY: {
                  type: "NUMBER",
                  description:
                    "Purchase price in Chinese Yuan from the active/promo price tag (首件 ¥ or 券后 ¥ or ¥).",
                },
                weight: {
                  type: "INTEGER",
                  description:
                    "Estimated weight in grams including practical packaging buffer.",
                },
                shippingType: {
                  type: "STRING",
                  enum: ["air", "sea"],
                  description: "Delivery type: 'air' or 'sea'.",
                },
                cropBox: {
                  type: "ARRAY",
                  items: { type: "INTEGER" },
                  description:
                    "Normalized [ymin, xmin, ymax, xmax] (0 to 1000) of the main product photo area ONLY (exclude status bar, red price bar, thumbnails).",
                },
              },
              required: [
                "imageIndex",
                "label",
                "priceCNY",
                "weight",
                "shippingType",
                "cropBox",
              ],
            },
          },
        },
        required: [
          "name",
          "section",
          "pddSearchQuery",
          "sellsCount",
          "imageIndices",
          "variants",
        ],
      },
    },
  },
  required: ["products"],
};

function parseBase64DataUrl(dataUrl: string): {
  mimeType: string;
  base64Data: string;
} {
  const match = dataUrl.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64Data: match[2] };
  }
  return { mimeType: "image/jpeg", base64Data: dataUrl };
}

export async function analyzeBatchScreenshots(params: {
  images: BatchImageInput[];
  instructions?: string;
  shippingChoice?: string;
  weightBufferGrams?: number;
}): Promise<{ products: AnalyzedProduct[]; provider: string | null }> {
  const {
    images,
    instructions = "",
    shippingChoice = "auto",
    weightBufferGrams = 100,
  } = params;

  if (images.length === 0) {
    throw new AiBatchError(
      "Добавьте хотя бы один скриншот для анализа",
      400,
      "BAD_REQUEST",
    );
  }

  const {
    geminiApiKey: GEMINI_API_KEY,
    geminiModel: SELECTED_GEMINI_MODEL,
    ioNetApiKey: IO_API_KEY,
    openaiApiKey: OPENAI_API_KEY,
    openrouterApiKey: OPENROUTER_API_KEY,
  } = await getAiKeys();

  if (
    !GEMINI_API_KEY &&
    !IO_API_KEY &&
    !OPENAI_API_KEY &&
    !OPENROUTER_API_KEY
  ) {
    throw new AiBatchError(
      "Не настроен ни один AI API-ключ. Добавьте ключ Google Gemini в настройках AI.",
      422,
      "NO_API_KEY",
    );
  }

  const imageNotesText = images
    .map((img) =>
      img.note?.trim()
        ? `- Фото #${img.index}: ${img.note.trim()}`
        : `- Фото #${img.index}: (без доп. пометки)`,
    )
    .join("\n");

  const shippingRule =
    shippingChoice === "sea"
      ? "ALL variants MUST use shippingType: 'sea'."
      : shippingChoice === "air"
        ? "ALL variants MUST use shippingType: 'air'."
        : "Choose 'sea' for heavier items (>= 600g like jeans, hoodies, jackets, shoes) and 'air' for lighter items (< 600g), unless user instructions specify otherwise.";

  const systemPrompt = `You are an expert e-commerce assistant analyzing Pinduoduo (拼多多) mobile screenshots.
You will receive ${images.length} numbered screenshot(s) (#1 to #${images.length}).

Your job is ONLY to extract structured product data into the JSON schema:
1. By default, each screenshot is 1 product with 1 variant, UNLESS the user instructions explicitly ask to combine specific screenshots (e.g. "объедини 2 и 3 фото в один товар" -> create 1 product with imageIndices: [2, 3] and 2 variants).
2. name: Clean, natural marketplace product title in Russian.
3. section: One of 'shoes', 'outerwear', 'tshirts', 'sweaters', 'pants', 'accessories'.
4. priceCNY: Exact purchase price in Chinese Yuan (number from 首件 ¥ / 券后 ¥ / main ¥ tag).
4. weight: Realistic product weight in GRAMS, ALREADY INCLUDING +${weightBufferGrams}g practical packaging margin. Reference weights:
   - T-shirt / thin longsleeve: ~260-350g
   - Knit sweater / cardigan: ~550-700g
   - Hoodie / zip-hoodie / sweatpants: ~650-850g
   - Jeans: ~700-800g
   - Jacket / leather jacket: ~700-1150g
   - Sneakers / shoes: ~1050-1250g
5. shippingType: ${shippingRule}
6. cropBox: [ymin, xmin, ymax, xmax] in 0..1000 normalized coordinates covering ONLY the main product photo (exclude the phone status bar at top and exclude the red price banner/thumbnails below).
7. Do NOT calculate UAH prices or selling prices — the app computes those automatically.

Per-image notes:
${imageNotesText}

User instructions:
${instructions.trim() || "(Нет дополнительных указаний)"}`;

  let parsedData: any = null;
  let providerUsed: string | null = null;
  const providerErrors: string[] = [];
  let rateLimited = false;

  if (GEMINI_API_KEY) {
    const geminiParts: any[] = [{ text: systemPrompt }];
    for (const img of images) {
      const { mimeType, base64Data } = parseBase64DataUrl(img.base64Image);
      geminiParts.push({ text: `[Фото #${img.index}]` });
      geminiParts.push({
        inline_data: { mime_type: mimeType, data: base64Data },
      });
    }

    const geminiTargets = SELECTED_GEMINI_MODEL
      ? [SELECTED_GEMINI_MODEL]
      : [
          "gemini-2.5-flash",
          "gemini-2.5-flash-lite",
          "gemini-2.0-flash",
          "gemini-2.0-flash-lite",
        ];

    for (const model of geminiTargets) {
      try {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: geminiParts }],
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema: GEMINI_BATCH_SCHEMA,
              },
            }),
          },
        );

        if (geminiRes.ok) {
          const resData = await geminiRes.json();
          let text = resData.candidates?.[0]?.content?.parts?.[0]?.text || "";
          text = text.replace(/```json/gi, "").replace(/```/g, "").trim();
          if (text) {
            parsedData = JSON.parse(text);
            providerUsed = `gemini:${model}`;
            break;
          }
          providerErrors.push(`${model}: пустой ответ от модели`);
        } else {
          const errText = await geminiRes.text();
          const formatted = formatGeminiHttpError(geminiRes.status, errText);
          providerErrors.push(`${model}: ${formatted}`);
          if (geminiRes.status === 429) rateLimited = true;
          if (
            geminiRes.status === 401 ||
            geminiRes.status === 403 ||
            (geminiRes.status === 400 && /API key not valid/i.test(errText))
          ) {
            break;
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        providerErrors.push(`${model}: ${msg}`);
      }
    }
  }

  if (!parsedData) {
    const fallbacks = [
      IO_API_KEY
        ? {
            name: "io.net",
            url: "https://api.intelligence.io.solutions/api/v1/chat/completions",
            key: IO_API_KEY,
            model: "qwen/qwen-2.5-vl-72b-instruct",
          }
        : null,
      OPENAI_API_KEY
        ? {
            name: "openai",
            url: "https://api.openai.com/v1/chat/completions",
            key: OPENAI_API_KEY,
            model: "gpt-4o-mini",
          }
        : null,
      OPENROUTER_API_KEY
        ? {
            name: "openrouter",
            url: "https://openrouter.ai/api/v1/chat/completions",
            key: OPENROUTER_API_KEY,
            model: "google/gemini-2.5-flash:free",
          }
        : null,
    ].filter(Boolean) as {
      name: string;
      url: string;
      key: string;
      model: string;
    }[];

    const userContent: any[] = [
      {
        type: "text",
        text: `${systemPrompt}\n\nReturn ONLY raw JSON matching: {"products":[{"name":"...","pddSearchQuery":"...","sellsCount":0,"imageIndices":[1],"variants":[{"imageIndex":1,"label":"Основной","priceCNY":0,"weight":700,"shippingType":"sea","cropBox":[62,0,518,1000]}]}]}`,
      },
    ];
    for (const img of images) {
      userContent.push({ type: "text", text: `[Фото #${img.index}]` });
      userContent.push({
        type: "image_url",
        image_url: { url: img.base64Image },
      });
    }

    for (const fb of fallbacks) {
      try {
        const res = await fetch(fb.url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${fb.key}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            model: fb.model,
            messages: [{ role: "user", content: userContent }],
            stream: false,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          let content = data.choices?.[0]?.message?.content || "";
          content = content.replace(/```json/gi, "").replace(/```/g, "").trim();
          if (content) {
            parsedData = JSON.parse(content);
            providerUsed = `${fb.name}:${fb.model}`;
            break;
          }
        } else {
          const errText = await res.text();
          providerErrors.push(
            `${fb.name} (${res.status}): ${errText.slice(0, 140)}`,
          );
          if (res.status === 429) rateLimited = true;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        providerErrors.push(`${fb.name}: ${msg}`);
      }
    }
  }

  if (!parsedData || !Array.isArray(parsedData.products)) {
    throw new AiBatchError(
      providerErrors[0] ||
        "Не удалось распознать скриншоты. Проверьте API-ключ и выбранную модель.",
      rateLimited ? 429 : 502,
      rateLimited ? "RATE_LIMIT" : "PROVIDER_ERROR",
      providerErrors,
    );
  }

  return { products: parsedData.products, provider: providerUsed };
}

export function applyCloudinaryCrop(url: string, cropBox?: number[]): string {
  if (!url.includes("/upload/")) return url;

  let x = 0;
  let y = 0.063;
  let w = 1.0;
  let h = 0.456;

  if (
    Array.isArray(cropBox) &&
    cropBox.length === 4 &&
    cropBox.every((n) => typeof n === "number" && !Number.isNaN(n))
  ) {
    const [ymin, xmin, ymax, xmax] = cropBox;
    if (
      ymin >= 0 &&
      xmin >= 0 &&
      ymax <= 1000 &&
      xmax <= 1000 &&
      ymax - ymin >= 120 &&
      xmax - xmin >= 120
    ) {
      x = xmin / 1000;
      y = ymin / 1000;
      w = (xmax - xmin) / 1000;
      h = (ymax - ymin) / 1000;
    }
  }

  const transform = `c_crop,g_north_west,x_${x.toFixed(3)},y_${y.toFixed(3)},w_${w.toFixed(3)},h_${h.toFixed(3)}`;
  return url.replace("/upload/", `/upload/${transform}/`);
}

export async function processAiImportJob(jobId: string): Promise<void> {
  try {
    const job = await prisma.aiImportJob.update({
      where: { id: jobId },
      data: { status: "processing", errorMessage: null },
    });

    const inputImages = Array.isArray(job.inputImages)
      ? (job.inputImages as { index: number; url: string; note?: string }[])
      : [];

    if (inputImages.length === 0) {
      throw new Error("В задаче нет изображений для обработки");
    }

    // Download uploaded images as base64 for AI analysis
    const encodedImages: BatchImageInput[] = await Promise.all(
      inputImages.map(async (item) => {
        const res = await fetch(item.url);
        if (!res.ok) {
          throw new Error(`Не удалось загрузить фото #${item.index}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        const mime = res.headers.get("content-type") || "image/jpeg";
        return {
          index: item.index,
          base64Image: `data:${mime};base64,${buf.toString("base64")}`,
          note: item.note,
        };
      }),
    );

    const { products: aiProducts, provider } = await analyzeBatchScreenshots({
      images: encodedImages,
      instructions: job.instructions || "",
      shippingChoice: job.shippingChoice,
      weightBufferGrams: job.weightBufferGrams,
    });

    const rates = await getExchangeRates();
    const rateCNY = rates.cny || 6.8;
    const rateUSD = rates.usd || 45.4;
    const markupNum = Math.max(0.1, job.markup || 1.8);

    const urlByIndex = new Map<number, string>();
    for (const item of inputImages) {
      urlByIndex.set(item.index, item.url);
    }

    const cropBoxByIndex = new Map<number, number[]>();
    for (const prod of aiProducts) {
      for (const v of prod.variants || []) {
        if (v.imageIndex && Array.isArray(v.cropBox)) {
          cropBoxByIndex.set(Number(v.imageIndex), v.cropBox);
        }
      }
    }

    const createdIds: string[] = [];

    for (let pIdx = 0; pIdx < aiProducts.length; pIdx++) {
      const prod = aiProducts[pIdx];
      const indices: number[] = Array.isArray(prod.imageIndices)
        ? prod.imageIndices.map(Number)
        : [pIdx + 1];

      const imageUrls = indices
        .map((idx1) => {
          const rawUrl = urlByIndex.get(idx1);
          if (!rawUrl) return null;
          return job.autoCrop
            ? applyCloudinaryCrop(rawUrl, cropBoxByIndex.get(idx1))
            : rawUrl;
        })
        .filter(Boolean) as string[];

      const rawVariants =
        Array.isArray(prod.variants) && prod.variants.length > 0
          ? prod.variants
          : [
              {
                imageIndex: indices[0] || 1,
                label: "Основной",
                priceCNY: 0,
                weight: 700,
                shippingType: (job.shippingChoice === "air" ? "air" : "sea") as
                  | "air"
                  | "sea",
                cropBox: [63, 0, 519, 1000],
              },
            ];

      const prodName = String(prod.name || `Товар #${pIdx + 1}`);
      const resolvedSection =
        normalizeSection(prod.section) ??
        inferProductSection(prodName, prod.pddSearchQuery);

      const created = await prisma.product.create({
        data: {
          name: prodName,
          section: resolvedSection,
          images: imageUrls,
          folderId: job.folderId,
          variants: {
            create: rawVariants.map((v, vIdx) => {
              const priceCNY = Number(v.priceCNY) || 0;
              const weight = Number(v.weight) || 0;
              const shippingType: "air" | "sea" =
                job.shippingChoice === "air" || job.shippingChoice === "sea"
                  ? (job.shippingChoice as "air" | "sea")
                  : v.shippingType === "air"
                    ? "air"
                    : "sea";
              const ratePerKg = getShippingRatePerKg(shippingType);
              const shippingUA =
                weight > 0
                  ? parseFloat(((weight / 1000) * ratePerKg * rateUSD).toFixed(2))
                  : null;
              const costUA = priceCNY * rateCNY;
              const priceInUA =
                costUA + (shippingUA || 0) > 0
                  ? Math.round((costUA + (shippingUA || 0)) * markupNum)
                  : null;
              const netPrice =
                priceInUA && priceInUA > 0
                  ? parseFloat((priceInUA * 0.97 - 30).toFixed(2))
                  : null;

              return {
                priceCNY,
                priceInUA,
                netPrice,
                weight: weight || null,
                purchasedCount: 1,
                sellsCount:
                  vIdx === 0 && prod.sellsCount ? Number(prod.sellsCount) : null,
                shippingUA,
                rateCNY,
                rateUSD,
                shippingType,
                pddSearchQuery: prod.pddSearchQuery || null,
                isIncluded: true,
              };
            }),
          },
        },
      });

      createdIds.push(created.id);
    }

    await prisma.aiImportJob.update({
      where: { id: jobId },
      data: {
        status: "done",
        createdCount: createdIds.length,
        createdProductIds: createdIds,
        provider: provider || null,
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Неизвестная ошибка фоновой задачи";
    console.error(`[AiImportJob ${jobId}] failed:`, err);
    await prisma.aiImportJob
      .update({
        where: { id: jobId },
        data: {
          status: "error",
          errorMessage: msg,
        },
      })
      .catch(() => {});
  }
}
