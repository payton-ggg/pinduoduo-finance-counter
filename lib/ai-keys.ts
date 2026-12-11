import { prisma } from "@/lib/prisma";

export interface ResolvedAiKeys {
  geminiApiKey: string;
  ioNetApiKey: string;
  openaiApiKey: string;
  openrouterApiKey: string;
  sources: {
    gemini: "db" | "env" | "none";
    ioNet: "db" | "env" | "none";
    openai: "db" | "env" | "none";
    openrouter: "db" | "env" | "none";
  };
}

export async function getAiKeys(): Promise<ResolvedAiKeys> {
  let dbSettings: {
    geminiApiKey: string | null;
    ioNetApiKey: string | null;
    openaiApiKey: string | null;
    openrouterApiKey: string | null;
  } | null = null;

  try {
    dbSettings = await prisma.appSettings.findUnique({
      where: { id: "default" },
    });
  } catch (err) {
    console.warn("[AI Keys] Failed to read AppSettings from DB:", err);
  }

  const envGemini =
    process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  const envIoNet = process.env.IO_NET || "";
  const envOpenai = process.env.OPENAI_API_KEY || "";
  const envOpenrouter = process.env.OPENROUTER_API_KEY || "";

  const geminiApiKey = (dbSettings?.geminiApiKey || envGemini).trim();
  const ioNetApiKey = (dbSettings?.ioNetApiKey || envIoNet).trim();
  const openaiApiKey = (dbSettings?.openaiApiKey || envOpenai).trim();
  const openrouterApiKey = (dbSettings?.openrouterApiKey || envOpenrouter).trim();

  return {
    geminiApiKey,
    ioNetApiKey,
    openaiApiKey,
    openrouterApiKey,
    sources: {
      gemini: dbSettings?.geminiApiKey ? "db" : envGemini ? "env" : "none",
      ioNet: dbSettings?.ioNetApiKey ? "db" : envIoNet ? "env" : "none",
      openai: dbSettings?.openaiApiKey ? "db" : envOpenai ? "env" : "none",
      openrouter: dbSettings?.openrouterApiKey
        ? "db"
        : envOpenrouter
          ? "env"
          : "none",
    },
  };
}

export function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 10) return "••••••••";
  return `${key.slice(0, 6)}••••${key.slice(-4)}`;
}

export function formatGeminiHttpError(status: number, bodyText: string): string {
  let apiMessage = "";
  try {
    const parsed = JSON.parse(bodyText);
    apiMessage = parsed?.error?.message || "";
  } catch {
    apiMessage = bodyText.slice(0, 160);
  }

  if (status === 400) {
    if (/API key not valid/i.test(apiMessage)) {
      return "Неверный ключ Google Gemini API (400). Проверьте ключ в настройках.";
    }
    return `Ошибка запроса к Gemini (400): ${apiMessage || "некорректные данные"}`;
  }
  if (status === 401 || status === 403) {
    return "Доступ к Google Gemini API отклонён (401/403). Проверьте права или корректность ключа.";
  }
  if (status === 404) {
    return "Модель Google Gemini недоступна для этого ключа (404).";
  }
  if (status === 429) {
    return "Превышен лимит запросов Google Gemini (429). Подождите немного или проверьте квоту.";
  }
  return `Ошибка Google Gemini API (${status})${apiMessage ? `: ${apiMessage}` : ""}`;
}
