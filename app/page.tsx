import { Suspense } from "react";
import Loading from "./loading";
import { prisma } from "@/lib/prisma";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import type { ProductUI } from "@/components/dashboard/ProductCard";
import { getExchangeRates } from "@/lib/rates";
import { AuthGate } from "@/components/auth/AuthGate";
import { getAuthRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function DashboardDataWrapper({
  initialFolderId,
  initialActiveTab,
  initialSection,
}: {
  initialFolderId: string | null;
  initialActiveTab: "active" | "archive";
  initialSection: string | null;
}) {
  const rates = await getExchangeRates();
  const rate = rates.cny;

  const role = await getAuthRole();
  if (!role) {
    return (
      <DashboardClient
        initialProducts={[]}
        globalRate={rate}
        globalUsdRate={rates.usd}
        initialFolderId={initialFolderId}
        initialActiveTab={initialActiveTab}
        initialSection={initialSection}
      />
    );
  }

  let data;
  try {
    data = await prisma.product.findMany({
      where: role === "restricted" ? { folder: { allowedForSecondPassword: true } } : undefined,
      include: {
        variants: true,
        expenses: true,
        incomes: true,
        folder: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  } catch (err) {
    console.error("[Dashboard] Failed to load products from Prisma:", err);
    throw err;
  }

  const mapped: ProductUI[] = data.map((p: any) => {
    const variants: any[] = Array.isArray(p.variants) ? p.variants : [];

    let totalSpent = 0;
    let totalPurchased = 0;
    let totalSells = 0;
    let totalShipping = 0;
    let totalManagement = 0;
    let totalWeight = 0;
    let firstPriceCNY = 0;
    let firstPriceInUA = 0;
    let firstNetPrice: number | undefined;
    let firstRateCNY: number | undefined;
    let firstRateUSD: number | undefined;

    let hasSetFirst = false;
    variants.forEach((v, i) => {
      if (v.isIncluded === false) return;

      const actualRateCNY = v.rateCNY || rate;
      const unitCost = (v.priceCNY || 0) * (actualRateCNY > 0 ? actualRateCNY : 1);
      const purchased = Number(v.purchasedCount) || 0;
      const goodsCost = unitCost * purchased;
      const shipping = Number(v.shippingUA) || 0;
      const management = Number(v.managementUAH) || 0;

      totalSpent += goodsCost + shipping + management;
      totalPurchased += purchased;
      totalSells += Number(v.sellsCount) || 0;
      totalShipping += shipping;
      totalManagement += management;
      totalWeight += (Number(v.weight) || 0) * purchased;

      if (!hasSetFirst) {
        firstPriceCNY = v.priceCNY || 0;
        firstPriceInUA = v.priceInUA || 0;
        firstNetPrice = v.netPrice;
        firstRateCNY = v.rateCNY;
        firstRateUSD = v.rateUSD;
        hasSetFirst = true;
      }
    });

    if (!hasSetFirst && variants.length > 0) {
      const v = variants[0];
      firstPriceCNY = v.priceCNY || 0;
      firstPriceInUA = v.priceInUA || 0;
      firstNetPrice = v.netPrice;
      firstRateCNY = v.rateCNY;
      firstRateUSD = v.rateUSD;
    }

    const income = Array.isArray(p.incomes)
      ? p.incomes.reduce(
          (sum: number, i: any) => sum + (Number(i.amount) || 0),
          0,
        )
      : 0;

    const img =
      Array.isArray(p.images) && p.images.length > 0
        ? p.images[0]
        : "https://placehold.co/400x300?text=No+Image";

    return {
      id: p.id,
      name: p.name,
      img,
      spent: totalSpent,
      income,
      priceCNY: firstPriceCNY,
      variantsList: variants.filter((v: any) => v.isIncluded !== false).map((v: any) => ({
        id: v.id,
        priceCNY: Number(v.priceCNY) || 0,
        priceInUA: v.priceInUA !== null && v.priceInUA !== undefined ? Number(v.priceInUA) : null,
        netPrice: v.netPrice !== null && v.netPrice !== undefined ? Number(v.netPrice) : null,
        rateCNY: v.rateCNY ?? null,
        rateUSD: v.rateUSD ?? null,
        purchasedCount: v.purchasedCount !== null && v.purchasedCount !== undefined ? Number(v.purchasedCount) : 0,
        sellsCount: v.sellsCount !== null && v.sellsCount !== undefined ? Number(v.sellsCount) : 0,
        shippingUA: v.shippingUA !== null && v.shippingUA !== undefined ? Number(v.shippingUA) : null,
        managementUAH: v.managementUAH !== null && v.managementUAH !== undefined ? Number(v.managementUAH) : null,
        weight: v.weight !== null && v.weight !== undefined ? Number(v.weight) : null,
        shippingType: v.shippingType || null,
        customShippingRate: v.customShippingRate !== null && v.customShippingRate !== undefined ? Number(v.customShippingRate) : null,
        commissionFlat: v.commissionFlat !== null && v.commissionFlat !== undefined ? Number(v.commissionFlat) : null,
        pddSearchQuery: v.pddSearchQuery ?? null,
        isIncluded: v.isIncluded ?? true,
      })),
      shippingUA: totalShipping || undefined,
      managementUAH: totalManagement || undefined,
      priceInUA: firstPriceInUA || 0,
      netPrice: firstNetPrice,
      totalPurchased,
      sellsCount: totalSells,
      archive: p.archive,
      rateCNY: firstRateCNY,
      rateUSD: firstRateUSD,
      section: p.section ?? null,
      folderId: p.folderId,
      folderName: p.folder?.name,
      folderIsPersonal: Boolean(p.folder?.isPersonal),
      weight: totalWeight || null,
      variantCount: variants.length,
    } as ProductUI;
  });

  return (
    <DashboardClient
      initialProducts={mapped}
      globalRate={rate}
      globalUsdRate={rates.usd}
      initialFolderId={initialFolderId}
      initialActiveTab={initialActiveTab}
      initialSection={initialSection}
    />
  );
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams:
    | Promise<{ folderId?: string; activeTab?: string; section?: string }>
    | { folderId?: string; activeTab?: string; section?: string };
}) {
  const resolvedSearchParams = await (searchParams instanceof Promise ? searchParams : Promise.resolve(searchParams));
  const initialFolderId = resolvedSearchParams?.folderId || null;
  const initialActiveTab = (resolvedSearchParams?.activeTab as "active" | "archive") || "active";
  const initialSection = resolvedSearchParams?.section || null;

  return (
    <AuthGate>
      <Suspense fallback={<Loading />}>
        <DashboardDataWrapper
          initialFolderId={initialFolderId}
          initialActiveTab={initialActiveTab}
          initialSection={initialSection}
        />
      </Suspense>
    </AuthGate>
  );
}
