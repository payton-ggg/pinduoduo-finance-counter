import { NextResponse } from "next/server";
import { getAuthRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatGeminiHttpError, getAiKeys, maskKey } from "@/lib/ai-keys";

export async function GET() {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const keys = await getAiKeys();
  return NextResponse.json({
    gemini: {
      configured: Boolean(keys.geminiApiKey),
      masked: maskKey(keys.geminiApiKey),
      source: keys.sources.gemini,
    },
    ioNet: {
      configured: Boolean(keys.ioNetApiKey),
      masked: maskKey(keys.ioNetApiKey),
      source: keys.sources.ioNet,
    },
    openai: {
      configured: Boolean(keys.openaiApiKey),
      masked: maskKey(keys.openaiApiKey),
      source: keys.sources.openai,
    },
    openrouter: {
      configured: Boolean(keys.openrouterApiKey),
      masked: maskKey(keys.openrouterApiKey),
      source: keys.sources.openrouter,
    },
  });
}

export async function PUT(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const data: {
      geminiApiKey?: string | null;
      ioNetApiKey?: string | null;
      openaiApiKey?: string | null;
      openrouterApiKey?: string | null;
    } = {};

    // Undefined = keep existing; empty string = clear DB override
    if (body.geminiApiKey !== undefined) {
      data.geminiApiKey = String(body.geminiApiKey).trim() || null;
    }
    if (body.ioNetApiKey !== undefined) {
      data.ioNetApiKey = String(body.ioNetApiKey).trim() || null;
    }
    if (body.openaiApiKey !== undefined) {
      data.openaiApiKey = String(body.openaiApiKey).trim() || null;
    }
    if (body.openrouterApiKey !== undefined) {
      data.openrouterApiKey = String(body.openrouterApiKey).trim() || null;
    }

    await prisma.appSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...data },
      update: data,
    });

    const updated = await getAiKeys();
    return NextResponse.json({
      ok: true,
      gemini: {
        configured: Boolean(updated.geminiApiKey),
        masked: maskKey(updated.geminiApiKey),
        source: updated.sources.gemini,
      },
      ioNet: {
        configured: Boolean(updated.ioNetApiKey),
        masked: maskKey(updated.ioNetApiKey),
        source: updated.sources.ioNet,
      },
      openai: {
        configured: Boolean(updated.openaiApiKey),
        masked: maskKey(updated.openaiApiKey),
        source: updated.sources.openai,
      },
      openrouter: {
        configured: Boolean(updated.openrouterApiKey),
        masked: maskKey(updated.openrouterApiKey),
        source: updated.sources.openrouter,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Не удалось сохранить настройки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const keys = await getAiKeys();
    const testKey = String(body.geminiApiKey || keys.geminiApiKey || "").trim();

    if (!testKey) {
      return NextResponse.json(
        { error: "Укажите Google Gemini API ключ для проверки" },
        { status: 400 },
      );
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${testKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with OK" }] }],
        }),
      },
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { ok: false, error: formatGeminiHttpError(res.status, errText) },
        { status: res.status === 429 ? 429 : 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Ключ Google Gemini рабочий (gemini-2.5-flash отвечает).",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Ошибка сети при проверке ключа";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
