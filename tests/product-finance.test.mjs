import { test } from "node:test";
import assert from "node:assert/strict";
import "./helpers/ts-loader.mjs";

const {
  calcOlxNetPrice,
  calcVariantMetrics,
  calcProductTotals,
  calcPaybackSummary,
  calcDashboardSummary,
  pluralizeRu,
} = await import("../lib/product-finance.ts");

test("calcOlxNetPrice applies 3% + 30 UAH default formula, clamps >= 0, and supports custom flat fee", () => {
  assert.equal(calcOlxNetPrice(1400), 1328);
  assert.equal(calcOlxNetPrice(2200), 2104);
  assert.equal(calcOlxNetPrice(1400, 0), 1358);
  assert.equal(calcOlxNetPrice(20), 0);
  assert.equal(calcOlxNetPrice(0), 0);
  assert.equal(calcOlxNetPrice(null), 0);
});

test("calcVariantMetrics computes unit cost, net price, margin, and markup", () => {
  const m = calcVariantMetrics(
    {
      priceCNY: 71,
      rateCNY: 6.8924,
      rateUSD: 45.86,
      weight: 400,
      purchasedCount: 2,
      sellsCount: 0,
      shippingType: "air",
      priceInUA: 1400,
    },
    { cny: 6.89, usd: 45.86 },
  );

  // 71 * 6.8924 = 489.3604; air shipping 0.4kg * 18.5 * 45.86 = 339.364
  assert.ok(Math.abs(m.purchaseUnitUAH - 489.3604) < 0.01);
  assert.ok(Math.abs(m.unitShippingUAH - 339.364) < 0.01);
  assert.ok(Math.abs(m.unitCostUAH - 828.7244) < 0.01);
  assert.equal(m.actualNetPrice, 1328);
  assert.ok(Math.abs(m.unitMargin - (1328 - 828.7244)) < 0.05);
  assert.ok(m.markupPercent !== null && m.markupPercent > 60 && m.markupPercent < 61);
});

test("calcProductTotals excludes isIncluded=false variants and avoids double counting income", () => {
  const totals = calcProductTotals(
    [
      {
        priceCNY: 100,
        rateCNY: 6,
        purchasedCount: 2,
        sellsCount: 1,
        shippingUA: 200,
        priceInUA: 1000,
        isIncluded: true,
      },
      {
        priceCNY: 500,
        rateCNY: 6,
        purchasedCount: 5,
        sellsCount: 5,
        priceInUA: 5000,
        isIncluded: false,
      },
    ],
    [{ amount: 940 }],
    { cny: 6, usd: 45 },
  );

  assert.equal(totals.totalPurchased, 2);
  assert.equal(totals.totalSells, 1);
  assert.equal(totals.totalCosts, 1400); // 2*600 + 200
  assert.equal(totals.totalIncome, 940);
  assert.equal(totals.remainingStock, 1);
});

test("calcPaybackSummary computes payback %, remaining deficit, and break-even units", () => {
  const summary = calcPaybackSummary(0, 1657.46, 1328);
  assert.equal(summary.paybackPercent, 0);
  assert.ok(Math.abs(summary.remainingToBreakEven - 1657.46) < 0.01);
  assert.equal(summary.unitsNeeded, 2);

  const paid = calcPaybackSummary(2000, 1657.46, 1328);
  assert.equal(paid.paybackPercent, 100);
  assert.equal(paid.remainingToBreakEven, 0);
  assert.equal(paid.unitsNeeded, 0);
});

test("calcDashboardSummary clamps actual profit at 0 when below break-even and counts missing prices", () => {
  const dash = calcDashboardSummary(
    [
      {
        id: "1",
        name: "A",
        img: "",
        spent: 1000,
        income: 200,
        priceCNY: 100,
        priceInUA: 1400,
        totalPurchased: 2,
        sellsCount: 0,
        folderId: "f1",
        folderName: "Shop",
        variantCount: 1,
      },
      {
        id: "2",
        name: "B",
        img: "",
        spent: 500,
        income: 0,
        priceCNY: 50,
        priceInUA: 0,
        totalPurchased: 1,
        sellsCount: 0,
        folderId: "f2",
        folderName: "Test",
        variantCount: 1,
      },
    ],
    6,
  );

  assert.equal(dash.totalSpent, 1500);
  assert.equal(dash.totalIncome, 200);
  assert.equal(dash.actualProfit, 0);
  assert.equal(dash.noPriceCount, 1);
  assert.equal(dash.folderDistribution.length, 2);
});

test("calcDashboardSummary excludes folderIsPersonal products from noPriceCount and projected resale profit", () => {
  const dash = calcDashboardSummary(
    [
      {
        id: "1",
        name: "Resale item",
        spent: 1000,
        income: 0,
        priceCNY: 100,
        priceInUA: 1400,
        totalPurchased: 1,
        sellsCount: 0,
        folderId: "f1",
        folderName: "Shop",
        folderIsPersonal: false,
      },
      {
        id: "2",
        name: "Personal item",
        spent: 800,
        income: 0,
        priceCNY: 100,
        priceInUA: 0,
        totalPurchased: 1,
        sellsCount: 0,
        folderId: "f-personal",
        folderName: "Личные траты",
        folderIsPersonal: true,
      },
    ],
    6,
  );

  assert.equal(dash.totalSpent, 1800);
  assert.equal(dash.noPriceCount, 0);
  assert.equal(dash.totalProjectedProfit, 328); // 1328 - 1000, not dragged down by -800
  assert.ok(Math.abs(dash.projectedRoi - 32.8) < 0.01);
});

test("pluralizeRu formats Russian noun forms accurately", () => {
  assert.equal(pluralizeRu(1, "товар", "товара", "товаров"), "товар");
  assert.equal(pluralizeRu(2, "товар", "товара", "товаров"), "товара");
  assert.equal(pluralizeRu(5, "товар", "товара", "товаров"), "товаров");
  assert.equal(pluralizeRu(11, "товар", "товара", "товаров"), "товаров");
  assert.equal(pluralizeRu(21, "версия", "версии", "версий"), "версия");
});
