import { describe, it } from "node:test";
import assert from "node:assert/strict";
import "./helpers/ts-loader.mjs";

const { getProductMetrics, sortProducts } = await import("../lib/sorting.ts");
const { SHIPPING_RATES } = await import("../lib/tariffs.ts");

describe("lib/sorting - getProductMetrics", () => {
  it("computes metrics for product without variants using shippingUA / purchased", () => {
    const product = {
      id: "p1",
      priceCNY: 100,
      rateCNY: 6.5,
      priceInUA: 1200,
      spent: 2000,
      totalPurchased: 4,
      shippingUA: 400,
      sellsCount: 2,
    };

    const metrics = getProductMetrics(product);

    // firstUnitShippingUAH = 400 / 4 = 100
    // firstPurchaseCostUAH = 100 * 6.5 + 100 = 750
    // actualNetPrice = 1200 * 0.97 - 30 = 1134
    // projectedRevenue = 4 * 1134 = 4536
    // projectedProfit = 4536 - 2000 = 2536
    // roi = (4536 / 2000 - 1) * 100 = 126.8
    assert.equal(metrics.firstUnitShippingUAH, 100);
    assert.equal(metrics.firstPurchaseCostUAH, 750);
    assert.equal(metrics.salePrice, 1200);
    assert.equal(metrics.purchasePlusSale, 1950);
    assert.equal(metrics.sales, 2);
    assert.equal(metrics.purchases, 4);
    assert.equal(metrics.salesPurchasesRatio, 50);
    assert.equal(metrics.projectedProfit, 2536);
    assert.ok(Math.abs(metrics.roi - 126.8) < 1e-9);
  });

  it("computes weight-based air shipping and respects globalRate fallback when no variants", () => {
    const product = {
      id: "p2",
      priceCNY: 50,
      weight: 500, // 0.5 kg
      rateUSD: 40,
      netPrice: 500,
      spent: 0,
      totalPurchased: 2,
      sellsCount: 1,
    };

    const metrics = getProductMetrics(product, 7);
    const expectedShipping = 0.5 * SHIPPING_RATES.air * 40; // 370
    const expectedCost = 50 * 7 + expectedShipping; // 720

    assert.equal(metrics.firstUnitShippingUAH, expectedShipping);
    assert.equal(metrics.firstPurchaseCostUAH, expectedCost);
    // spent is 0 while projectedRevenue is 2 * 500 = 1000 -> roi sentinel 999999
    assert.equal(metrics.projectedProfit, 1000);
    assert.equal(metrics.roi, 999999);
  });

  it("uses included variants only and applies custom/sea shipping rates and commissionFlat", () => {
    const product = {
      id: "p3",
      spent: 1000,
      totalPurchased: 5,
      sellsCount: 3,
      rateCNY: 6,
      rateUSD: 40,
      variantsList: [
        {
          id: "v-excluded",
          isIncluded: false,
          priceCNY: 999,
          priceInUA: 9999,
          purchasedCount: 100,
        },
        {
          id: "v1",
          isIncluded: true,
          priceCNY: 20,
          priceInUA: 400,
          weight: 1000,
          shippingType: "sea",
          purchasedCount: 2,
          commissionFlat: 20,
        },
        {
          id: "v2",
          isIncluded: true,
          priceCNY: 30,
          netPrice: 450,
          purchasedCount: 3,
        },
      ],
    };

    const metrics = getProductMetrics(product);
    const expectedFirstShipping = (1000 / 1000) * SHIPPING_RATES.sea * 40; // 292
    const expectedFirstCost = 20 * 6 + expectedFirstShipping; // 412
    // v1 net = 400 * 0.97 - 20 = 368; rev1 = 2 * 368 = 736
    // v2 net = 450; rev2 = 3 * 450 = 1350
    // total projectedRevenue = 2086; projectedProfit = 2086 - 1000 = 1086
    assert.equal(metrics.firstUnitShippingUAH, expectedFirstShipping);
    assert.equal(metrics.firstPurchaseCostUAH, expectedFirstCost);
    assert.equal(metrics.salePrice, 400);
    assert.equal(metrics.projectedProfit, 1086);
    assert.ok(Math.abs(metrics.roi - 108.6) < 1e-9);
  });

  it("handles zero purchasedCount and zero spent gracefully", () => {
    const metrics = getProductMetrics({ id: "empty" });
    assert.equal(metrics.roi, 0);
    assert.equal(metrics.salesPurchasesRatio, 0);
    assert.equal(metrics.projectedProfit, 0);
    assert.equal(metrics.firstPurchaseCostUAH, 0);
  });
});

describe("lib/sorting - sortProducts", () => {
  const products = [
    {
      id: "low",
      priceCNY: 10,
      rateCNY: 7,
      priceInUA: 200,
      spent: 500,
      totalPurchased: 10,
      sellsCount: 1, // ratio 10%
      netPrice: 100, // rev 1000 -> roi 100%
    },
    {
      id: "high",
      priceCNY: 100,
      rateCNY: 7,
      priceInUA: 1500,
      spent: 1000,
      totalPurchased: 2,
      sellsCount: 2, // ratio 100%
      netPrice: 1400, // rev 2800 -> roi 180%
    },
    {
      id: "mid",
      priceCNY: 50,
      rateCNY: 7,
      priceInUA: 600,
      spent: 1000,
      totalPurchased: 5,
      sellsCount: 3, // ratio 60%
      netPrice: 500, // rev 2500 -> roi 150%
    },
  ];

  it("returns input reference unchanged when sortBy is default", () => {
    const sorted = sortProducts(products, "default", "desc");
    assert.equal(sorted, products);
  });

  it("does not mutate the original array and sorts by each sort key", () => {
    const snapshot = products.map((p) => p.id);

    assert.deepEqual(
      sortProducts(products, "price_sale", "asc").map((p) => p.id),
      ["low", "mid", "high"]
    );
    assert.deepEqual(
      sortProducts(products, "price_sale", "desc").map((p) => p.id),
      ["high", "mid", "low"]
    );
    assert.deepEqual(
      sortProducts(products, "roi", "desc").map((p) => p.id),
      ["high", "mid", "low"]
    );
    assert.deepEqual(
      sortProducts(products, "purchase_sale_sum", "asc").map((p) => p.id),
      ["low", "mid", "high"]
    );
    assert.deepEqual(
      sortProducts(products, "best_sales", "desc").map((p) => p.id),
      ["mid", "high", "low"]
    );
    assert.deepEqual(
      sortProducts(products, "large_purchases", "desc").map((p) => p.id),
      ["low", "mid", "high"]
    );
    assert.deepEqual(
      sortProducts(products, "sales_purchases_ratio", "desc").map((p) => p.id),
      ["high", "mid", "low"]
    );

    assert.deepEqual(
      products.map((p) => p.id),
      snapshot
    );
  });
});
