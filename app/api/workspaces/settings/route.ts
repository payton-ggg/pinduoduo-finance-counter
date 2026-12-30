import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { masterPrisma } from "@/lib/prisma";
import { initializeTenantDatabase } from "@/lib/workspace-schema";

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.isCustomWorkspace || !session.workspace) {
    return NextResponse.json(
      { error: "Доступно только для пользовательских пространств" },
      { status: 400 },
    );
  }

  const ws = session.workspace;
  return NextResponse.json({
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    databaseUrl: ws.databaseUrl,
    cloudinaryCloudName: ws.cloudinaryCloudName,
    cloudinaryApiKey: ws.cloudinaryApiKey,
    hasCloudinarySecret: Boolean(ws.cloudinaryApiSecret),
  });
}

export async function PUT(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.isCustomWorkspace || !session.workspace) {
    return NextResponse.json(
      { error: "Доступно только для пользовательских пространств" },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();
    const updateData: Record<string, string> = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2) {
        return NextResponse.json(
          { error: "Название должно быть минимум 2 символа" },
          { status: 400 },
        );
      }
      const slug = name.toLowerCase();
      const conflict = await masterPrisma.workspace.findFirst({
        where: {
          id: { not: session.workspace.id },
          OR: [{ slug }, { name: { equals: name, mode: "insensitive" } }],
        },
      });
      if (conflict) {
        return NextResponse.json(
          { error: "Это название пространства уже занято" },
          { status: 409 },
        );
      }
      updateData.name = name;
      updateData.slug = slug;
    }

    let newPassword: string | null = null;
    if (body.password !== undefined && String(body.password).trim()) {
      const pw = String(body.password).trim();
      if (pw.length < 3) {
        return NextResponse.json(
          { error: "Пароль должен быть минимум 3 символа" },
          { status: 400 },
        );
      }
      updateData.password = pw;
      newPassword = pw;
    }

    if (body.databaseUrl !== undefined) {
      const dbUrl = String(body.databaseUrl).trim();
      if (!dbUrl) {
        return NextResponse.json(
          { error: "Database URL не может быть пустым" },
          { status: 400 },
        );
      }
      if (dbUrl !== session.workspace.databaseUrl) {
        await initializeTenantDatabase(dbUrl);
      }
      updateData.databaseUrl = dbUrl;
    }

    if (body.cloudinaryCloudName !== undefined) {
      updateData.cloudinaryCloudName = String(body.cloudinaryCloudName).trim();
    }
    if (body.cloudinaryApiKey !== undefined) {
      updateData.cloudinaryApiKey = String(body.cloudinaryApiKey).trim();
    }
    if (
      body.cloudinaryApiSecret !== undefined &&
      String(body.cloudinaryApiSecret).trim()
    ) {
      updateData.cloudinaryApiSecret = String(body.cloudinaryApiSecret).trim();
    }

    const updated = await masterPrisma.workspace.update({
      where: { id: session.workspace.id },
      data: updateData,
    });

    const response = NextResponse.json({
      ok: true,
      name: updated.name,
      slug: updated.slug,
      databaseUrl: updated.databaseUrl,
      cloudinaryCloudName: updated.cloudinaryCloudName,
      cloudinaryApiKey: updated.cloudinaryApiKey,
      hasCloudinarySecret: Boolean(updated.cloudinaryApiSecret),
    });

    if (newPassword) {
      response.cookies.set("site_password", newPassword, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (err: any) {
    console.error("Update workspace settings error:", err);
    return NextResponse.json(
      { error: err?.message || "Не удалось обновить настройки пространства" },
      { status: 400 },
    );
  }
}
