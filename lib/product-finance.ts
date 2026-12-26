export type FinanceRates = {
  cny?: number;
  usd?: number;
};

export type FinanceVariantInput = {
  id?: string;
  priceCNY?: number | null;
  priceInUA?: number | null;
  netPrice?: number | null;
  weight?: number | null;
  pddSearchQuery?: string | null;
  sellsCount?: number | null;
  purchasedCount?: number | null;
  shippingUA?: number | null;
  managementUAH?: number | null;
  rateCNY?: number | null;
  rateUSD?: number | null;
  shippingType?: string | null;
  customShippingRate?: number | null;
  commissionFlat?: number | null;
  isIncluded?: boolean | null;
};

export type FinanceIncomeInput = {
  amount?: number | null;
};

export type VariantMetrics = {
  rateCNY: number;
  rateUSD: number;
  priceCNY: number;
  priceInUA: number;
  purchased: number;
  sells: number;
  unitWeight: number;
  purchaseUnitUAH: number;
  unitShippingUAH: number;
  unitManagementUAH: number;
  unitCostUAH: number;
  actualNetPrice: number;
  unitMargin: number;
  markupPercent: number | null;
  goodsCostUAH: number;
  shippingTotalUAH: number;
  managementTotalUAH: number;
  totalCostsUAH: number;
  potentialRevenueUAH: number;
  estimatedIncomeUAH: number;
  shippingRatePerKgUSD: number;
};

export type ProductTotals = {
  totalPurchased: number;
  totalSells: number;
  remainingStock: number;
  totalCosts: number;
  totalIncome: number;
  variantEstimatedIncome: number;
  totalPotentialRevenue: number;
  potentialProfit: number;
  netMargin: number;
  totalWeight: number;
  totalGoodsCostUAH: number;
  totalShippingUAH: number;
  totalManagementUAH: number;
  roi: number;
  currentRoi: number;
  sellRatio: number;
  avgGrossPrice: number;
  avgNetPrice: number;
};

export type PaybackSummary = {
  paybackPercent: number;
  remainingToBreakEven: number;
  unitsNeeded: number;
};

export type DashboardProductInput = {
  id: string | number;
  name: string;
  spent: number;
  income: number;
  priceCNY: number;
  priceInUA?: number | null;
  netPrice?: number | null;
  totalPurchased?: number | null;
  sellsCount?: number | null;
  folderId?: string | null;
  folderName?: string | null;
  folderIsPersonal?: boolean;
  variantsList?: FinanceVariantInput[];
};

export type FolderDistributionItem = {
  folderId: string;
  folderName: string;
  count: number;
  percent: number;
  color: string;
};

export type DashboardSummary = {
  totalSpent: number;
  totalIncome: number;
  actualProfit: number;
  paybackPercent: number;
  totalProjectedRevenue: number;
  totalProjectedProfit: number;
  projectedRoi: number;
  totalSoldUnits: number;
  totalPurchasedUnits: number;
  noPriceCount: number;
  folderCount: number;
  productCount: number;
  folderDistribution: FolderDistributionItem[];
};

const FOLDER_PALETTE = [
  "#69a1c9",
  "#a78bfa",
  "#f5b453",
  "#ef4444",
  "#64748b",
  "#4ade80",
  "#ec4899",
  "#2dd4bf",
];

export function getFolderColor(folderId?: string | null, indexFallback = 0): string {
  if (!folderId) return FOLDER_PALETTE[indexFallback % FOLDER_PALETTE.length];
  let hash = 0;
  for (let i = 0; i < folderId.length; i++) {
    hash = (hash * 31 + folderId.charCodeAt(i)) >>> 0;
  }
  return FOLDER_PALETTE[hash % FOLDER_PALETTE.length];
}

export function resolveShippingRatePerKg(
  shippingType?: string | null,
  customShippingRate?: number | null,
): number {
  if (shippingType === "sea") return 7.3;
  if (shippingType === "custom") return Number(customShippingRate) || 0;
  return 18.5;
}

/**
 * Computes net UAH payout after OLX commission (3% + flat fee, default 30 UAH).
 */
export function calcOlxNetPrice(
  priceInUA?: number | null,
  commissionFlat?: number | null,
): number {
  const gross = Number(priceInUA) || 0;
  if (gross <= 0) return 0;
  const flat = commissionFlat ?? 30;
  return Math.max(0, Math.round((gross * 0.97 - flat) * 100) / 100);
}

/**
 * Computes per-unit and batch financial metrics for a single product variant.
 */
export function calcVariantMetrics(
  v: FinanceVariantInput,
  rates: FinanceRates = {},
  shippingRateOverride?: number,
): VariantMetrics {
  const rateCNY = Number(v.rateCNY) || Number(rates.cny) || 0;
  const rateUSD = Number(v.rateUSD) || Number(rates.usd) || 0;
  const priceCNY = Number(v.priceCNY) || 0;
  const priceInUA = Number(v.priceInUA) || 0;
  const purchased = Number(v.purchasedCount) || 0;
  const sells = Number(v.sellsCount) || 0;
  const shippingTotalUAH = Number(v.shippingUA) || 0;
  const managementTotalUAH = Number(v.managementUAH) || 0;
  const unitWeight = Number(v.weight) || 0;

  const shippingRatePerKgUSD =
    shippingRateOverride ??
    resolveShippingRatePerKg(v.shippingType, v.customShippingRate);

  const purchaseUnitUAH = priceCNY * (rateCNY > 0 ? rateCNY : 1);

  let unitShippingUAH = 0;
  if (purchased > 0 && shippingTotalUAH > 0) {
    unitShippingUAH = shippingTotalUAH / purchased;
  } else if (unitWeight > 0 && rateUSD > 0) {
    unitShippingUAH = (unitWeight / 1000) * shippingRatePerKgUSD * rateUSD;
  }

  const unitManagementUAH = purchased > 0 ? managementTotalUAH / purchased : 0;
  const unitCostUAH = purchaseUnitUAH + unitShippingUAH + unitManagementUAH;

  const actualNetPrice =
    v.netPrice !== undefined && v.netPrice !== null && Number(v.netPrice) > 0
      ? Number(v.netPrice)
      : calcOlxNetPrice(priceInUA, v.commissionFlat);

  const unitMargin = actualNetPrice > 0 ? actualNetPrice - unitCostUAH : 0;
  const markupPercent =
    unitCostUAH > 0 && actualNetPrice > 0
      ? (actualNetPrice / unitCostUAH - 1) * 100
      : null;

  const goodsCostUAH = purchased * purchaseUnitUAH;
  const totalCostsUAH = goodsCostUAH + shippingTotalUAH + managementTotalUAH;
  const potentialRevenueUAH = purchased * actualNetPrice;
  const estimatedIncomeUAH = sells * actualNetPrice;

  return {
    rateCNY,
    rateUSD,
    priceCNY,
    priceInUA,
    purchased,
    sells,
    unitWeight,
    purchaseUnitUAH,
    unitShippingUAH,
    unitManagementUAH,
    unitCostUAH,
    actualNetPrice,
    unitMargin,
    markupPercent,
    goodsCostUAH,
    shippingTotalUAH,
    managementTotalUAH,
    totalCostsUAH,
    potentialRevenueUAH,
    estimatedIncomeUAH,
    shippingRatePerKgUSD,
  };
}

/**
 * Aggregates product-level totals across included variants and recorded incomes.
 * Uses recorded incomes when present to avoid double-counting against sellsCount.
 */
export function calcProductTotals(
  variants: FinanceVariantInput[] = [],
  incomes: FinanceIncomeInput[] = [],
  rates: FinanceRates = {},
): ProductTotals {
  let totalPurchased = 0;
  let totalSells = 0;
  let totalCosts = 0;
  let variantEstimatedIncome = 0;
  let totalPotentialRevenue = 0;
  let totalWeight = 0;
  let totalGoodsCostUAH = 0;
  let totalShippingUAH = 0;
  let totalManagementUAH = 0;

  let weightedGrossSum = 0;
  let weightedNetSum = 0;
  let weightedCount = 0;

  for (const v of variants) {
    if (v.isIncluded === false) continue;
    const m = calcVariantMetrics(v, rates);
    totalPurchased += m.purchased;
    totalSells += m.sells;
    totalCosts += m.totalCostsUAH;
    variantEstimatedIncome += m.estimatedIncomeUAH;
    totalPotentialRevenue += m.potentialRevenueUAH;
    totalWeight += m.unitWeight * m.purchased;
    totalGoodsCostUAH += m.goodsCostUAH;
    totalShippingUAH += m.shippingTotalUAH;
    totalManagementUAH += m.managementTotalUAH;

    if (m.actualNetPrice > 0) {
      const weightQty = m.purchased > 0 ? m.purchased : 1;
      weightedGrossSum += m.priceInUA * weightQty;
      weightedNetSum += m.actualNetPrice * weightQty;
      weightedCount += weightQty;
    }
  }

  const recordedIncome = incomes.reduce(
    (sum, inc) => sum + (Number(inc?.amount) || 0),
    0,
  );
  const totalIncome = recordedIncome > 0 ? recordedIncome : variantEstimatedIncome;
  const remainingStock = Math.max(0, totalPurchased - totalSells);
  const potentialProfit = totalPotentialRevenue - totalCosts;
  const netMargin = totalIncome - totalCosts;

  const roi =
    totalCosts > 0 ? (totalPotentialRevenue / totalCosts - 1) * 100 : 0;
  const currentRoi =
    totalCosts > 0 ? (totalIncome / totalCosts - 1) * 100 : 0;
  const sellRatio =
    totalPurchased > 0 ? (totalSells / totalPurchased) * 100 : 0;

  const avgGrossPrice = weightedCount > 0 ? weightedGrossSum / weightedCount : 0;
  const avgNetPrice = weightedCount > 0 ? weightedNetSum / weightedCount : 0;

  return {
    totalPurchased,
    totalSells,
    remainingStock,
    totalCosts,
    totalIncome,
    variantEstimatedIncome,
    totalPotentialRevenue,
    potentialProfit,
    netMargin,
    totalWeight,
    totalGoodsCostUAH,
    totalShippingUAH,
    totalManagementUAH,
    roi,
    currentRoi,
    sellRatio,
    avgGrossPrice,
    avgNetPrice,
  };
}

/**
 * Computes break-even payback progress and estimated units needed to reach zero.
 */
export function calcPaybackSummary(
  totalIncome: number,
  totalCosts: number,
  avgNetPrice: number,
): PaybackSummary {
  if (totalCosts <= 0) {
    return {
      paybackPercent: totalIncome > 0 ? 100 : 0,
      remainingToBreakEven: 0,
      unitsNeeded: 0,
    };
  }

  const paybackPercent = Math.min(100, Math.max(0, (totalIncome / totalCosts) * 100));
  const remainingToBreakEven = Math.max(0, totalCosts - totalIncome);
  const unitsNeeded =
    remainingToBreakEven > 0 && avgNetPrice > 0
      ? Math.ceil(remainingToBreakEven / avgNetPrice)
      : 0;

  return {
    paybackPercent,
    remainingToBreakEven,
    unitsNeeded,
  };
}

/**
 * Computes aggregate KPI metrics and folder distribution for the dashboard.
 */
export function calcDashboardSummary(
  products: DashboardProductInput[],
  globalRate = 0,
  folderColorLookup?: Map<string, string>,
): DashboardSummary {
  let totalSpent = 0;
  let resaleSpent = 0;
  let totalIncome = 0;
  let totalProjectedRevenue = 0;
  let totalSoldUnits = 0;
  let totalPurchasedUnits = 0;
  let noPriceCount = 0;

  const folderMap = new Map<string, { name: string; count: number }>();

  for (const p of products) {
    const spent = Number(p.spent) || 0;
    totalSpent += spent;
    totalIncome += Number(p.income) || 0;
    totalSoldUnits += Number(p.sellsCount) || 0;
    totalPurchasedUnits += Number(p.totalPurchased) || 0;

    if (!p.folderIsPersonal) {
      resaleSpent += spent;
      if (p.variantsList && p.variantsList.length > 0) {
        const included = p.variantsList.filter((v) => v.isIncluded !== false);
        let hasSalePrice = false;
        for (const v of included) {
          const net =
            v.netPrice !== undefined && v.netPrice !== null && Number(v.netPrice) > 0
              ? Number(v.netPrice)
              : calcOlxNetPrice(v.priceInUA, v.commissionFlat);
          if ((Number(v.priceInUA) || 0) > 0 || net > 0) {
            hasSalePrice = true;
          }
          const qty = Number(v.purchasedCount ?? p.totalPurchased) || 0;
          totalProjectedRevenue += qty * net;
        }
        if (!hasSalePrice) {
          noPriceCount += 1;
        }
      } else {
        const net =
          p.netPrice !== undefined && p.netPrice !== null && Number(p.netPrice) > 0
            ? Number(p.netPrice)
            : calcOlxNetPrice(p.priceInUA, 30);
        if (!((Number(p.priceInUA) || 0) > 0 || net > 0)) {
          noPriceCount += 1;
        }
        totalProjectedRevenue += (Number(p.totalPurchased) || 0) * net;
      }
    }

    const fId = p.folderId || "unassigned";
    const fName = p.folderName || "Без папки";
    const entry = folderMap.get(fId);
    if (entry) {
      entry.count += 1;
    } else {
      folderMap.set(fId, { name: fName, count: 1 });
    }
  }

  const totalProjectedProfit = totalProjectedRevenue - resaleSpent;
  const actualProfit = Math.max(0, totalIncome - totalSpent);
  const paybackPercent =
    totalSpent > 0 ? Math.min(100, Math.max(0, (totalIncome / totalSpent) * 100)) : 0;
  const projectedRoi =
    resaleSpent > 0 ? (totalProjectedProfit / resaleSpent) * 100 : 0;

  const totalCount = products.length;
  const folderDistribution: FolderDistributionItem[] = Array.from(
    folderMap.entries(),
  ).map(([folderId, data], idx) => ({
    folderId,
    folderName: data.name,
    count: data.count,
    percent: totalCount > 0 ? (data.count / totalCount) * 100 : 0,
    color: folderColorLookup?.get(folderId) || getFolderColor(folderId, idx),
  }));

  void globalRate;

  return {
    totalSpent,
    totalIncome,
    actualProfit,
    paybackPercent,
    totalProjectedRevenue,
    totalProjectedProfit,
    projectedRoi,
    totalSoldUnits,
    totalPurchasedUnits,
    noPriceCount,
    folderCount: folderMap.size,
    productCount: totalCount,
    folderDistribution,
  };
}

/**
 * Selects the Russian plural form for an integer count.
 */
export function pluralizeRu(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(Math.floor(count));
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 19) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

/**
 * Formats a number with space thousands separator in ru-RU style.
 */
export function formatUAH(
  value: number,
  decimals = 0,
  showPlus = false,
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absFormatted = Math.abs(safe).toLocaleString("ru-RU", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const sign = safe < 0 ? "-" : showPlus && safe > 0 ? "+" : "";
  return `${sign}${absFormatted} ₴`;
}
