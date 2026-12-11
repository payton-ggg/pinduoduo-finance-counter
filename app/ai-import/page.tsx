import { prisma } from "@/lib/prisma";
import { getAuthRole } from "@/lib/auth";
import { getExchangeRates } from "@/lib/rates";
import { AuthGate } from "@/components/auth/AuthGate";
import { AppShell } from "@/components/layout/AppShell";
import { AiImportClient } from "@/components/ai/AiImportClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AiImportPage({
  searchParams,
}: {
  searchParams: Promise<{ folderId?: string }>;
}) {
  const sp = await searchParams;
  const role = await getAuthRole();
  const rates = await getExchangeRates();

  const folders = role
    ? await prisma.folder.findMany({
        where:
          role === "restricted"
            ? { allowedForSecondPassword: true }
            : undefined,
        select: { id: true, name: true },
        orderBy: { order: "asc" },
      })
    : [];

  return (
    <AuthGate>
      <AppShell activeSection="ai-import">
        <div className="max-w-6xl mx-auto">
          <AiImportClient
            initialFolders={folders}
            initialFolderId={sp?.folderId || null}
            rates={{ cny: rates.cny, usd: rates.usd }}
          />
        </div>
      </AppShell>
    </AuthGate>
  );
}
