import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { v2 as cloudinary } from "cloudinary";
import { masterPrisma, getPrismaForDatabaseUrl } from "@/lib/prisma";
import { initializeTenantDatabase } from "@/lib/workspace-schema";

async function testPostgresConnection(databaseUrl: string): Promise<void> {
  if (
    !databaseUrl.startsWith("postgres://") &&
    !databaseUrl.startsWith("postgresql://")
  ) {
    throw new Error(
      "URL базы данных должен начинаться с postgresql:// или postgres://",
    );
  }
  const client = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });
  try {
    await client.$connect();
    await client.$queryRawUnsafe("SELECT 1");
  } finally {
    await client.$disconnect().catch(() => {});
  }
}

async function testCloudinaryConnection(
  cloudName: string,
  apiKey: string,
  apiSecret: string,
): Promise<void> {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Заполните Cloud Name, API Key и API Secret");
  }
  await new Promise<void>((resolve, reject) => {
    cloudinary.api.ping(
      {
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      },
      (err) => {
        if (err) {
          reject(
            new Error(
              err.message ||
                "Не удалось подключиться к Cloudinary. Проверьте ключи.",
            ),
          );
        } else {
          resolve();
        }
      },
    );
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action || "create");

    if (action === "testDb") {
      const databaseUrl = String(body.databaseUrl || "").trim();
      await testPostgresConnection(databaseUrl);
      return NextResponse.json({
        ok: true,
        message: "Подключение к PostgreSQL успешно!",
      });
    }

    if (action === "testCloudinary") {
      await testCloudinaryConnection(
        String(body.cloudinaryCloudName || "").trim(),
        String(body.cloudinaryApiKey || "").trim(),
        String(body.cloudinaryApiSecret || "").trim(),
      );
      return NextResponse.json({
        ok: true,
        message: "Ключи Cloudinary подтверждены!",
      });
    }

    // Create workspace
    const name = String(body.name || "").trim();
    const password = String(body.password || "").trim();
    const databaseUrl = String(body.databaseUrl || "").trim();
    const cloudinaryCloudName = String(body.cloudinaryCloudName || "").trim();
    const cloudinaryApiKey = String(body.cloudinaryApiKey || "").trim();
    const cloudinaryApiSecret = String(body.cloudinaryApiSecret || "").trim();
    const geminiApiKey = String(body.geminiApiKey || "").trim();

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Укажите название пространства (минимум 2 символа)" },
        { status: 400 },
      );
    }
    if (!password || password.length < 3) {
      return NextResponse.json(
        { error: "Укажите пароль для входа (минимум 3 символа)" },
        { status: 400 },
      );
    }
    if (!databaseUrl) {
      return NextResponse.json(
        { error: "Укажите PostgreSQL Database URL" },
        { status: 400 },
      );
    }
    if (!cloudinaryCloudName || !cloudinaryApiKey || !cloudinaryApiSecret) {
      return NextResponse.json(
        { error: "Заполните все 3 поля Cloudinary" },
        { status: 400 },
      );
    }

    const slug = name.toLowerCase();
    const existing = await masterPrisma.workspace.findFirst({
      where: {
        OR: [{ slug }, { name: { equals: name, mode: "insensitive" } }],
      },
    });
    if (existing) {
      return NextResponse.json(
        {
          error:
            "Пространство с таким названием уже существует. Выберите другое имя.",
        },
        { status: 409 },
      );
    }

    // 1. Verify Cloudinary
    await testCloudinaryConnection(
      cloudinaryCloudName,
      cloudinaryApiKey,
      cloudinaryApiSecret,
    );

    // 2. Verify Postgres & auto-create all tables + starter folder
    await testPostgresConnection(databaseUrl);
    await initializeTenantDatabase(databaseUrl);

    // 3. Save optional Gemini API key into tenant DB's AppSettings
    if (geminiApiKey) {
      const tenantClient = getPrismaForDatabaseUrl(databaseUrl);
      await tenantClient.appSettings.upsert({
        where: { id: "default" },
        create: { id: "default", geminiApiKey },
        update: { geminiApiKey },
      });
    }

    // 4. Register workspace in master DB
    const workspace = await masterPrisma.workspace.create({
      data: {
        slug,
        name,
        password,
        databaseUrl,
        cloudinaryCloudName,
        cloudinaryApiKey,
        cloudinaryApiSecret,
      },
    });

    const response = NextResponse.json({
      ok: true,
      workspace: {
        id: workspace.id,
        slug: workspace.slug,
        name: workspace.name,
      },
    });

    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict" as const,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    };
    response.cookies.set("site_password", password, cookieOpts);
    response.cookies.set("workspace_id", workspace.id, cookieOpts);
    return response;
  } catch (err: any) {
    console.error("Workspace API error:", err);
    return NextResponse.json(
      { error: err?.message || "Ошибка создания пространства" },
      { status: 400 },
    );
  }
}
