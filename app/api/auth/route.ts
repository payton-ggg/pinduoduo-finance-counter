import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth";

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    role: session.role,
    isCustomWorkspace: session.isCustomWorkspace,
    workspaceName: session.workspace?.name || null,
    workspaceSlug: session.workspace?.slug || null,
  });
}

export async function POST(req: NextRequest) {
  const { password, workspace } = await req.json();
  const workspaceInput = typeof workspace === "string" ? workspace.trim() : "";

  if (workspaceInput) {
    const normalizedSlug = workspaceInput.toLowerCase();
    const ws = await prisma.workspace.findFirst({
      where: {
        OR: [
          { slug: normalizedSlug },
          { name: { equals: workspaceInput, mode: "insensitive" } },
        ],
      },
    });

    if (!ws || ws.password !== password) {
      return NextResponse.json(
        { ok: false, error: "Неверное пространство или пароль" },
        { status: 401 },
      );
    }

    const response = NextResponse.json({
      ok: true,
      role: "admin",
      isCustomWorkspace: true,
      workspaceName: ws.name,
      workspaceSlug: ws.slug,
    });
    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict" as const,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    };
    response.cookies.set("site_password", password, cookieOpts);
    response.cookies.set("workspace_id", ws.id, cookieOpts);
    return response;
  }

  const correctPassword = process.env.SITE_PASSWORD;
  const correctPassword2 = process.env.SITE_PASSWORD2;

  if (!correctPassword) {
    return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 });
  }

  let role: "admin" | "restricted" | null = null;
  if (password === correctPassword) {
    role = "admin";
  } else if (correctPassword2 && password === correctPassword2) {
    role = "restricted";
  }

  if (role) {
    const response = NextResponse.json({ ok: true, role });
    response.cookies.set("site_password", password, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });
    response.cookies.set("workspace_id", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
    return response;
  }

  return NextResponse.json({ ok: false, error: "Неверный пароль" }, { status: 401 });
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  const clearOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  };
  response.cookies.set("site_password", "", clearOpts);
  response.cookies.set("workspace_id", "", clearOpts);
  return response;
}
