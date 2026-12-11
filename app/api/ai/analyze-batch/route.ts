import { NextResponse } from "next/server";
import { getAuthRole } from "@/lib/auth";
import { formatGeminiHttpError, getAiKeys } from "@/lib/ai-keys";

interface BatchImageInput {
  index: number;
  base64Image: string;
  note?: string;
}

const GEMINI_BATCH_SCHEMA = {
  type: "OBJECT",
  properties: {
    products: {
      type: "ARRAY",
      description:
        "List of products extracted from the screenshots. Combine multiple screenshots into one product ONLY if the user instructions ask to combine them or if they are clearly parts of the same set/product as instructed.",
      items: {
        type: "OBJECT",
        properties: {
          name: {
            type: "STRING",
            description:
              "Clean, attractive marketplace product title in Russian (concise, include brand/style/color).",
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

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const images: BatchImageInput[] = Array.isArray(body.images)
      ? body.images
      : [];
    const instructions = String(body.instructions || "").trim();
    const shippingChoice = String(body.shippingChoice || "auto");
    const weightBufferGrams = Number(body.weightBufferGrams ?? 100);

    if (images.length === 0) {
      return NextResponse.json(
        { error: "Добавьте хотя бы один скриншот для анализа" },
        { status: 400 },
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
      return NextResponse.json(
        {
          error:
            "Не настроен ни один AI API-ключ. Добавьте ключ Google Gemini в настройках AI.",
          code: "NO_API_KEY",
        },
        { status: 422 },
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
3. priceCNY: Exact purchase price in Chinese Yuan (number from 首件 ¥ / 券后 ¥ / main ¥ tag).
4. weight: Realistic product weight in GRAMS, ALREADY INCLUDING +${weightBufferGrams}g practical packaging margin. Reference weights (before or after buffer):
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
${instructions || "(Нет дополнительных указаний)"}`;

    let parsedData: any = null;
    let providerUsed: string | null = null;
    const providerErrors: string[] = [];
    let rateLimited = false;

    // 1. Google Gemini API (with strict responseSchema)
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
            let text =
              resData.candidates?.[0]?.content?.parts?.[0]?.text || "";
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

    // 2. Fallback OpenAI-compatible Vision API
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
            content = content
              .replace(/```json/gi, "")
              .replace(/```/g, "")
              .trim();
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
      return NextResponse.json(
        {
          error:
            providerErrors[0] ||
            "Не удалось распознать скриншоты. Проверьте API-ключ и выбранную модель.",
          details: providerErrors,
          code: rateLimited ? "RATE_LIMIT" : "PROVIDER_ERROR",
        },
        { status: rateLimited ? 429 : 502 },
      );
    }

    return NextResponse.json({
      products: parsedData.products,
      provider: providerUsed,
    });
  } catch (err: any) {
    console.error("Batch AI analyze error:", err);
    return NextResponse.json(
      { error: err?.message || "Внутренняя ошибка при анализе скриншотов" },
      { status: 500 },
    );
  }
}
