import { getExchangeRates } from "@/lib/rates";
import { CalculatorClient } from "@/components/calculator/CalculatorClient";
import { AuthGate } from "@/components/auth/AuthGate";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CalculatorPage() {
  const rates = await getExchangeRates();

  return (
    <AuthGate>
      <AppShell activeSection="calculator">
        <div className="max-w-5xl mx-auto">
          <CalculatorClient rates={rates} />
        </div>
      </AppShell>
    </AuthGate>
  );
}
