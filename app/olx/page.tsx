import { Suspense } from "react";
import { AuthGate } from "@/components/auth/AuthGate";
import { OlxHub } from "@/components/olx/OlxHub";
import { AppShell } from "@/components/layout/AppShell";
import { getExchangeRates } from "@/lib/rates";
import { OlxContentSkeleton } from "./loading";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OlxPage() {
  const rates = await getExchangeRates();
  const rate = rates.cny || 5.8;

  return (
    <AuthGate>
      <AppShell
        activeSection="olx"
        panelClassName="!p-0 overflow-hidden h-[calc(100vh-56px)] lg:h-[calc(100vh-16px)] flex flex-col"
      >
        <Suspense fallback={<OlxContentSkeleton />}>
          <OlxHub globalRate={rate} />
        </Suspense>
      </AppShell>
    </AuthGate>
  );
}
