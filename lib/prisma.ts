import { AsyncLocalStorage } from "node:async_hooks";
import { cookies } from "next/headers";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as {
  masterPrisma?: PrismaClient;
  tenantClients?: Map<string, PrismaClient>;
};

export const masterPrisma: PrismaClient =
  globalForPrisma.masterPrisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.masterPrisma = masterPrisma;
}

const tenantClients: Map<string, PrismaClient> =
  globalForPrisma.tenantClients || new Map<string, PrismaClient>();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.tenantClients = tenantClients;
}

export function getPrismaForDatabaseUrl(databaseUrl: string): PrismaClient {
  const existing = tenantClients.get(databaseUrl);
  if (existing) return existing;

  const client = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });
  // Keep pool bounded
  if (tenantClients.size >= 30) {
    const firstKey = tenantClients.keys().next().value;
    if (firstKey) {
      const old = tenantClients.get(firstKey);
      tenantClients.delete(firstKey);
      old?.$disconnect().catch(() => {});
    }
  }
  tenantClients.set(databaseUrl, client);
  return client;
}

export const workspacePrismaStorage = new AsyncLocalStorage<PrismaClient>();

export async function runWithWorkspacePrisma<T>(
  databaseUrl: string | null | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const client = databaseUrl
    ? getPrismaForDatabaseUrl(databaseUrl)
    : masterPrisma;
  return workspacePrismaStorage.run(client, fn);
}

export async function getActivePrisma(): Promise<PrismaClient> {
  const scoped = workspacePrismaStorage.getStore();
  if (scoped) return scoped;

  try {
    const cookieStore = await cookies();
    const workspaceId = cookieStore.get("workspace_id")?.value;
    const password = cookieStore.get("site_password")?.value;

    if (workspaceId && password) {
      const ws = await masterPrisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { password: true, databaseUrl: true },
      });
      if (ws && ws.password === password && ws.databaseUrl) {
        return getPrismaForDatabaseUrl(ws.databaseUrl);
      }
    }
  } catch {
    // Outside request context or during tests
  }

  return masterPrisma;
}

const TENANT_MODELS = new Set([
  "product",
  "variant",
  "folder",
  "expense",
  "income",
  "olxAccount",
  "olxThread",
  "olxMessage",
  "cannedResponse",
  "appSettings",
  "aiImportJob",
]);

const ensuredSectionClients = new WeakMap<PrismaClient, Promise<void>>();

async function ensureProductSectionColumn(client: PrismaClient): Promise<void> {
  let pending = ensuredSectionClients.get(client);
  if (!pending) {
    pending = client
      .$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "section" TEXT;`,
      )
      .then(() => {})
      .catch(() => {
        ensuredSectionClients.delete(client);
      });
    ensuredSectionClients.set(client, pending);
  }
  await pending;
}

export const prisma: PrismaClient = new Proxy(masterPrisma, {
  get(target, prop, receiver) {
    if (prop === "workspace") {
      return Reflect.get(target, prop, receiver);
    }

    if (typeof prop === "string" && TENANT_MODELS.has(prop)) {
      return new Proxy(
        {},
        {
          get(_mTarget, method) {
            return async (...args: any[]) => {
              const client = await getActivePrisma();
              if (prop === "product") {
                await ensureProductSectionColumn(client);
              }
              const delegate = (client as any)[prop];
              return delegate[method](...args);
            };
          },
        },
      );
    }

    if (prop === "$transaction") {
      return async (arg: any, options?: any) => {
        const client = await getActivePrisma();
        return (client as any).$transaction(arg, options);
      };
    }

    if (
      prop === "$queryRaw" ||
      prop === "$queryRawUnsafe" ||
      prop === "$executeRaw" ||
      prop === "$executeRawUnsafe"
    ) {
      return async (...args: any[]) => {
        const client = await getActivePrisma();
        return (client as any)[prop](...args);
      };
    }

    return Reflect.get(target, prop, receiver);
  },
});
