import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export interface WorkspaceConfig {
  id: string;
  slug: string;
  name: string;
  databaseUrl: string;
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
}

export interface AuthSession {
  role: "admin" | "restricted";
  isCustomWorkspace: boolean;
  workspace: WorkspaceConfig | null;
}

export async function getAuthSession(): Promise<AuthSession | null> {
  try {
    const cookieStore = await cookies();
    const password = cookieStore.get("site_password")?.value;
    const workspaceId = cookieStore.get("workspace_id")?.value;

    if (!password) {
      return null;
    }

    if (workspaceId) {
      const ws = await prisma.workspace.findUnique({
        where: { id: workspaceId },
      });
      if (!ws || ws.password !== password) {
        return null;
      }
      return {
        role: "admin",
        isCustomWorkspace: true,
        workspace: {
          id: ws.id,
          slug: ws.slug,
          name: ws.name,
          databaseUrl: ws.databaseUrl,
          cloudinaryCloudName: ws.cloudinaryCloudName,
          cloudinaryApiKey: ws.cloudinaryApiKey,
          cloudinaryApiSecret: ws.cloudinaryApiSecret,
        },
      };
    }

    if (password === process.env.SITE_PASSWORD) {
      return { role: "admin", isCustomWorkspace: false, workspace: null };
    }

    if (process.env.SITE_PASSWORD2 && password === process.env.SITE_PASSWORD2) {
      return { role: "restricted", isCustomWorkspace: false, workspace: null };
    }

    return null;
  } catch (e) {
    console.error("Failed to read auth cookies:", e);
    return null;
  }
}

export async function getAuthRole(): Promise<"admin" | "restricted" | null> {
  const session = await getAuthSession();
  return session?.role ?? null;
}
