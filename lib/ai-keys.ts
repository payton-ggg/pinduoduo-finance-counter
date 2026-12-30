import { getActivePrisma, masterPrisma } from "@/lib/prisma";

export interface ResolvedAiKeys {
  geminiApiKey: string;
  geminiModel: string;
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

export interface GeminiModelInfo {
  id: string;
  displayName: string;
  description: string;
}

export async function getAiKeys(): Promise<ResolvedAiKeys> {
  let dbSettings: {
    geminiApiKey: string | null;
    geminiModel: string | null;
    ioNetApiKey: string | null;
    openaiApiKey: string | null;
    openrouterApiKey: string | null;
  } | null = null;

  let allowEnvFallback = true;
  try {
    const db = await getActivePrisma();
    allowEnvFallback = db === masterPrisma;
    dbSettings = await db.appSettings.findUnique({
      where: { id: "default" },
    });
  } catch (err) {
    console.warn("[AI Keys] Failed to read AppSettings from DB:", err);
  }

  const envGemini = allowEnvFallback
    ? process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || ""
    : "";
  const envIoNet = allowEnvFallback ? process.env.IO_NET || "" : "";
  const envOpenai = allowEnvFallback ? process.env.OPENAI_API_KEY || "" : "";
  const envOpenrouter = allowEnvFallback
    ? process.env.OPENROUTER_API_KEY || ""
    : "";

  const geminiApiKey = (dbSettings?.geminiApiKey || envGemini).trim();
  const geminiModel = (dbSettings?.geminiModel || "").trim();
  const ioNetApiKey = (dbSettings?.ioNetApiKey || envIoNet).trim();
  const openaiApiKey = (dbSettings?.openaiApiKey || envOpenai).trim();
  const openrouterApiKey = (dbSettings?.openrouterApiKey || envOpenrouter).trim();

  return {
    geminiApiKey,
    geminiModel,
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
    return "Превышен лимит запросов Google Gemini (429). Подождите немного или выберите другую модель.";
  }
  return `Ошибка Google Gemini API (${status})${apiMessage ? `: ${apiMessage}` : ""}`;
}

const EXCLUDED_MODEL_KEYWORDS = [
  "embedding",
  "aqa",
  "imagen",
  "veo",
  "tts",
  "audio",
  "live",
  "robotics",
  "computer-use",
  "deep-research",
  "gemma",
  "bisect",
];

export async function fetchSuitableGeminiModels(
  apiKey: string,
): Promise<GeminiModelInfo[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}&pageSize=100`,
    { method: "GET" },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(formatGeminiHttpError(res.status, errText));
  }

  const data = await res.json();
  const rawModels: any[] = Array.isArray(data.models) ? data.models : [];

  const suitable = rawModels
    .filter((m) => {
      const name: string = m.name || "";
      const id = name.replace(/^models\//, "").toLowerCase();
      const methods: string[] = Array.isArray(m.supportedGenerationMethods)
        ? m.supportedGenerationMethods
        : [];
      if (!methods.includes("generateContent")) return false;
      if (!id.includes("gemini")) return false;
      if (EXCLUDED_MODEL_KEYWORDS.some((kw) => id.includes(kw))) return false;
      return true;
    })
    .map((m) => ({
      id: String(m.name || "").replace(/^models\//, ""),
      displayName: String(m.displayName || m.name || "").replace(
        /^models\//,
        "",
      ),
      description: String(m.description || ""),
    }));

  // Sort newest / flash / pro versions to top
  suitable.sort((a, b) => {
    const score = (id: string) => {
      let s = 0;
      if (id.includes("2.5")) s += 30;
      else if (id.includes("3")) s += 35;
      else if (id.includes("2.0")) s += 20;
      else if (id.includes("1.5")) s += 10;
      if (id.includes("flash-lite")) s += 4;
      else if (id.includes("flash")) s += 6;
      else if (id.includes("pro")) s += 5;
      if (id.includes("exp") || id.includes("preview")) s -= 2;
      return s;
    };
    return score(b.id) - score(a.id) || a.id.localeCompare(b.id);
  });

  return suitable;
}
