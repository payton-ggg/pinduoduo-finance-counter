import { after, NextResponse } from "next/server";
import { getAuthRole, getAuthSession } from "@/lib/auth";
import { prisma, runWithWorkspacePrisma } from "@/lib/prisma";
import { processAiImportJob } from "@/lib/ai-batch";
import { getAiKeys } from "@/lib/ai-keys";

export async function GET() {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const jobs = await prisma.aiImportJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 15,
  });

  const folders = await prisma.folder.findMany({
    select: { id: true, name: true },
  });
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  return NextResponse.json({
    jobs: jobs.map((j) => ({
      ...j,
      folderName: folderMap.get(j.folderId) || "Папка",
    })),
  });
}

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const role = session.role;
  const workspaceDatabaseUrl = session.workspace?.databaseUrl || null;

  try {
    const keys = await getAiKeys();
    if (
      !keys.geminiApiKey &&
      !keys.ioNetApiKey &&
      !keys.openaiApiKey &&
      !keys.openrouterApiKey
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

    const body = await req.json();
    const folderId = String(body.folderId || "").trim();
    const images = Array.isArray(body.images) ? body.images : [];

    if (!folderId) {
      return NextResponse.json(
        { error: "Выберите папку для создания товаров" },
        { status: 400 },
      );
    }
    if (images.length === 0) {
      return NextResponse.json(
        { error: "Добавьте хотя бы один скриншот" },
        { status: 400 },
      );
    }

    const folder = await prisma.folder.findUnique({ where: { id: folderId } });
    if (!folder) {
      return NextResponse.json({ error: "Папка не найдена" }, { status: 404 });
    }
    if (role === "restricted" && !folder.allowedForSecondPassword) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const job = await prisma.aiImportJob.create({
      data: {
        status: "pending",
        folderId,
        instructions: String(body.instructions || "").trim() || null,
        shippingChoice: String(body.shippingChoice || "auto"),
        weightBufferGrams: Number(body.weightBufferGrams ?? 100),
        markup: Math.max(0.1, Number(body.markup ?? 1.8)),
        autoCrop: body.autoCrop !== false,
        inputImages: images,
        totalImages: images.length,
      },
    });

    // Run AI analysis & product creation in the background after response is sent
    after(() =>
      runWithWorkspacePrisma(workspaceDatabaseUrl, () =>
        processAiImportJob(job.id),
      ),
    );

    return NextResponse.json(
      {
        job: {
          ...job,
          folderName: folder.name,
        },
      },
      { status: 202 },
    );
  } catch (err: any) {
    console.error("Create AI job error:", err);
    return NextResponse.json(
      { error: err?.message || "Не удалось запустить фоновую задачу" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const role = await getAuthRole();
  if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await req.json().catch(() => ({}));
  if (id) {
    await prisma.aiImportJob.deleteMany({ where: { id: String(id) } });
  } else {
    await prisma.aiImportJob.deleteMany({
      where: { status: { in: ["done", "error"] } },
    });
  }
  return NextResponse.json({ ok: true });
}
