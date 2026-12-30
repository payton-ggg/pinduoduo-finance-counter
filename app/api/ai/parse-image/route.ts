import { NextResponse } from "next/server";
import { getAuthRole } from "@/lib/auth";
import { formatGeminiHttpError, getAiKeys } from "@/lib/ai-keys";

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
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

    const { imageUrl, base64Image } = await req.json();

    if (!imageUrl && !base64Image) {
      return NextResponse.json(
        { error: "Не передано изображение (imageUrl или base64Image)" },
        { status: 400 },
      );
    }

    const imageSource =
      imageUrl ||
      (base64Image?.startsWith("data:")
        ? base64Image
        : `data:image/jpeg;base64,${base64Image}`);

    const systemPrompt = `You are an AI specialized in analyzing e-commerce screenshots from Chinese platforms like Pinduoduo (拼多多).
Extract the following information from the screenshot image:
- name: Clean, natural marketplace product title in Russian (concise, descriptive, include brand/style/color if visible, e.g. "Джинсы JNWZ прямые винтажные тёмно-серые Clean Fit").
- section: Product category key — MUST be one of: "shoes" (обувь), "outerwear" (верхняя одежда), "tshirts" (футболки), "sweaters" (кофты/худи/свитера), "pants" (штаны/джинсы/шорты), "accessories" (аксессуары/сумки/кепки/ремни/очки).
- priceCNY: Purchase price in Chinese Yuan (numeric value from the active/promo price tag like 首件 ¥ or 券后 ¥ or main ¥ price).
- weight: Realistic estimated product weight in GRAMS including +100g practical packaging margin (e.g. t-shirt/longsleeve: 300-350, knit sweater: 600-700, hoodie/zip-hoodie: 750-850, jeans: 700-800, jacket: 700-1150, sneakers: 1050-1250, bag/clutch: 500-700).
- shippingType: Recommended shipping type ("sea" for heavy items >= 600g like jeans/hoodies/shoes, "air" for lighter items < 600g).
- pddSearchQuery: Short search query in Chinese for finding this product on Pinduoduo.
- sellsCount: Number of units sold if present (e.g. "已拼10万+件" -> 100000), otherwise 0.
- cropBox: Normalized bounding box [ymin, xmin, ymax, xmax] (integers 0 to 1000) of the main product photo area ONLY (exclude the phone status bar at top, exclude the red price banner, thumbnails, and text below the photo).

Return ONLY a valid JSON object with keys: name, section, priceCNY, weight, shippingType, pddSearchQuery, sellsCount, cropBox.
No markdown formatting, no code blocks, only raw JSON.`;

    let parsedData: any = null;
    let providerUsed: string | null = null;
    const providerErrors: string[] = [];
    let rateLimited = false;

    // 1. Google Gemini API (Primary)
    if (GEMINI_API_KEY) {
      try {
        let base64Data = "";
        let mimeType = "image/jpeg";

        if (imageUrl) {
          const imgRes = await fetch(imageUrl);
          if (!imgRes.ok) {
            throw new Error(`Не удалось загрузить фото по URL (${imgRes.status})`);
          }
          const arrayBuf = await imgRes.arrayBuffer();
          base64Data = Buffer.from(arrayBuf).toString("base64");
          mimeType = imgRes.headers.get("content-type") || "image/jpeg";
        } else if (base64Image) {
          const match = base64Image.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
          if (match) {
            mimeType = match[1];
            base64Data = match[2];
          } else {
            base64Data = base64Image;
          }
        }

        const geminiTargets = SELECTED_GEMINI_MODEL
          ? [{ ver: "v1beta", model: SELECTED_GEMINI_MODEL }]
          : [
              { ver: "v1beta", model: "gemini-2.5-flash" },
              { ver: "v1beta", model: "gemini-2.5-flash-lite" },
              { ver: "v1beta", model: "gemini-2.0-flash" },
              { ver: "v1beta", model: "gemini-2.0-flash-lite" },
            ];

        for (const target of geminiTargets) {
          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/${target.ver}/models/${target.model}:generateContent?key=${GEMINI_API_KEY}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: systemPrompt },
                      {
                        inline_data: {
                          mime_type: mimeType,
                          data: base64Data,
                        },
                      },
                    ],
                  },
                ],
                generationConfig: {
                  responseMimeType: "application/json",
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
              providerUsed = `gemini:${target.model}`;
              break;
            }
            providerErrors.push(
              `${target.model}: пустой ответ от модели`,
            );
          } else {
            const errText = await geminiRes.text();
            const formatted = formatGeminiHttpError(geminiRes.status, errText);
            providerErrors.push(`${target.model}: ${formatted}`);
            if (geminiRes.status === 429) {
              rateLimited = true;
            }
            // Stop immediately on invalid API key (400/401/403)
            if (
              geminiRes.status === 401 ||
              geminiRes.status === 403 ||
              (geminiRes.status === 400 && /API key not valid/i.test(errText))
            ) {
              break;
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        providerErrors.push(`Gemini: ${msg}`);
      }
    }

    // 2. Fallback: IO.net / OpenAI / OpenRouter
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

      for (const fb of fallbacks) {
        try {
          const completionRes = await fetch(fb.url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${fb.key}`,
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              model: fb.model,
              messages: [
                { role: "system", content: systemPrompt },
                {
                  role: "user",
                  content: [
                    {
                      type: "text",
                      text: "Analyze this Pinduoduo screenshot and extract product details as JSON.",
                    },
                    {
                      type: "image_url",
                      image_url: { url: imageSource },
                    },
                  ],
                },
              ],
              stream: false,
            }),
          });

          if (completionRes.ok) {
            const completionData = await completionRes.json();
            let content =
              completionData.choices?.[0]?.message?.content || "";
            content = content
              .replace(/```json/gi, "")
              .replace(/```/g, "")
              .trim();
            if (content) {
              parsedData = JSON.parse(content);
              providerUsed = `${fb.name}:${fb.model}`;
              break;
            }
            providerErrors.push(`${fb.name}: пустой ответ`);
          } else {
            const errBody = await completionRes.text();
            providerErrors.push(
              `${fb.name} (${completionRes.status}): ${errBody.slice(0, 140)}`,
            );
            if (completionRes.status === 429) rateLimited = true;
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          providerErrors.push(`${fb.name}: ${msg}`);
        }
      }
    }

    if (!parsedData) {
      return NextResponse.json(
        {
          error:
            providerErrors[0] ||
            "Не удалось распознать скриншот. Проверьте API-ключ в настройках.",
          details: providerErrors,
          code: rateLimited ? "RATE_LIMIT" : "PROVIDER_ERROR",
        },
        { status: rateLimited ? 429 : 502 },
      );
    }

    return NextResponse.json({
      data: parsedData,
      provider: providerUsed,
      success: true,
    });
  } catch (error: any) {
    console.error("AI image parse error:", error);
    return NextResponse.json(
      {
        error: error?.message || "Внутренняя ошибка при разборе скриншота",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}
