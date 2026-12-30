import { NextResponse } from "next/server";
import { getAuthRole } from "@/lib/auth";
import { formatGeminiHttpError, getAiKeys } from "@/lib/ai-keys";

const BASE_URL = "https://api.intelligence.io.solutions/api/v1";

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { text } = await req.json();
    if (!text || !String(text).trim()) {
      return NextResponse.json(
        { error: "Введите текст товара для распознавания" },
        { status: 400 },
      );
    }

    const {
      geminiApiKey: GEMINI_API_KEY,
      geminiModel: SELECTED_GEMINI_MODEL,
      ioNetApiKey: IO_API_KEY,
    } = await getAiKeys();

    if (!GEMINI_API_KEY && !IO_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Не настроен AI API-ключ. Добавьте ключ Google Gemini в настройках AI.",
          code: "NO_API_KEY",
        },
        { status: 422 },
      );
    }

    const systemPrompt = `You are an AI assistant that extracts product information from user text and returns ONLY a valid JSON object.
Extract these fields:
- name (string) — product name in Russian
- section (string) — one of: "shoes", "outerwear", "tshirts", "sweaters", "pants", "accessories" (обувь, верхняя одежда, футболки, кофты, штаны, аксессуары)
- priceCNY (number) — purchase price in Chinese Yuan
- priceInUA (number) — selling price in Ukrainian Hryvnia
- weight (number) — weight in grams
- pddSearchQuery (string) — search text for finding the product on Pinduoduo
- sellsCount (number) — number of units sold
- purchasedCount (number) — number of units purchased
- shippingUA (number) — shipping cost in UAH
- managementUAH (number) — management expenses in UAH

If a field is not mentioned, omit it or set it to null/0 appropriately. Return only the JSON object, no markdown code blocks, no other text.`;

    let parsedData: any = null;
    const errors: string[] = [];

    if (GEMINI_API_KEY) {
      const modelsToTry = SELECTED_GEMINI_MODEL
        ? [SELECTED_GEMINI_MODEL]
        : ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
      for (const model of modelsToTry) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                { parts: [{ text: `${systemPrompt}\n\nUser text:\n${text}` }] },
              ],
              generationConfig: { responseMimeType: "application/json" },
            }),
          },
        );
        if (res.ok) {
          const data = await res.json();
          const raw = (data.candidates?.[0]?.content?.parts?.[0]?.text || "")
            .replace(/```json/gi, "")
            .replace(/```/g, "")
            .trim();
          if (raw) {
            parsedData = JSON.parse(raw);
            break;
          }
          errors.push(`${model}: пустой ответ`);
        } else {
          const errText = await res.text();
          errors.push(`${model}: ${formatGeminiHttpError(res.status, errText)}`);
          if (
            res.status === 401 ||
            res.status === 403 ||
            (res.status === 400 && /API key not valid/i.test(errText))
          ) {
            break;
          }
        }
      }
    }

    if (!parsedData && IO_API_KEY) {
      const completionRes = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${IO_API_KEY}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model: "mistralai/Mistral-Large-Instruct-2411",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text },
          ],
          stream: false,
        }),
      });

      if (completionRes.ok) {
        const completionData = await completionRes.json();
        let content = completionData.choices?.[0]?.message?.content || "";
        content = content.replace(/```json/gi, "").replace(/```/g, "").trim();
        if (content) {
          parsedData = JSON.parse(content);
        } else {
          errors.push("IO.net: пустой ответ");
        }
      } else {
        const errorText = await completionRes.text();
        errors.push(`IO.net (${completionRes.status}): ${errorText.slice(0, 140)}`);
      }
    }

    if (!parsedData) {
      return NextResponse.json(
        {
          error:
            errors[0] ||
            "Не удалось распознать текст. Проверьте API-ключ в настройках.",
          details: errors,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ data: parsedData, verified: true });
  } catch (error: any) {
    console.error("AI parse error:", error);
    return NextResponse.json(
      { error: error?.message || "Ошибка при распознавании текста" },
      { status: 500 },
    );
  }
}
