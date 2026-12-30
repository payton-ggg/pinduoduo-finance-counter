import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { testContext, resetTestContext } from "./helpers/ts-loader.mjs";

const {
  PRODUCT_SECTIONS,
  isValidSection,
  normalizeSection,
  inferProductSection,
  getEffectiveSection,
} = await import("../lib/sections.ts");

const bulkSectionRoute = await import("../app/api/products/bulk-section/route.ts");

function jsonRequest(url, method, body) {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("lib/sections", () => {
  it("defines the 6 expected sections in order", () => {
    assert.deepEqual(
      PRODUCT_SECTIONS.map((s) => s.label),
      ["Обувь", "Верхняя одежда", "Футболки", "Кофты", "Штаны", "Аксессуары"],
    );
  });

  it("validates and normalizes section keys and Russian labels", () => {
    assert.equal(isValidSection("shoes"), true);
    assert.equal(isValidSection("invalid"), false);
    assert.equal(normalizeSection("  OUTERWEAR "), "outerwear");
    assert.equal(normalizeSection("Верхняя одежда"), "outerwear");
    assert.equal(normalizeSection("Кофты"), "sweaters");
    assert.equal(normalizeSection("unknown"), null);
    assert.equal(normalizeSection(null), null);
  });

  it("infers product sections accurately from names and disambiguates compound phrases", () => {
    assert.equal(inferProductSection("Кроссовки Nike Air Force 1"), "shoes");
    assert.equal(inferProductSection("Ботинки Timberland зимние"), "shoes");
    assert.equal(inferProductSection("Куртка пуховик The North Face"), "outerwear");
    assert.equal(inferProductSection("Джинсовая куртка винтажная"), "outerwear");
    assert.equal(inferProductSection("Футболка оверсайз Stussy"), "tshirts");
    assert.equal(inferProductSection("Майка спортивная базовая"), "tshirts");
    assert.equal(inferProductSection("Худи зип на флисе"), "sweaters");
    assert.equal(inferProductSection("Свитшот Stone Island"), "sweaters");
    assert.equal(inferProductSection("Джинсы JNWZ прямые тёмно-серые"), "pants");
    assert.equal(inferProductSection("Шорты карго летние"), "pants");
    assert.equal(inferProductSection("Сумка через плечо мессенджер"), "accessories");
    assert.equal(inferProductSection("Носки высокие для кроссовок"), "accessories");
    assert.equal(
      inferProductSection(
        "Зип-худи Grailz серо-чёрное с принтом Cuntier",
        "Protocol index talk Grailz连帽衫外套",
      ),
      "sweaters",
    );
    assert.equal(inferProductSection("AirPods Pro 2"), null);
  });

  it("prefers explicit product.section over inferred section", () => {
    assert.equal(
      getEffectiveSection({ name: "Кроссовки Nike", section: "accessories" }),
      "accessories",
    );
    assert.equal(
      getEffectiveSection({ name: "Кроссовки Nike", section: null }),
      "shoes",
    );
  });
});

describe("POST /api/products/bulk-section", () => {
  const originalPw = process.env.SITE_PASSWORD;
  const originalPw2 = process.env.SITE_PASSWORD2;
  const originalConsoleError = console.error;

  beforeEach(() => {
    resetTestContext();
    process.env.SITE_PASSWORD = "admin-pw";
    process.env.SITE_PASSWORD2 = "restricted-pw";
    console.error = () => {};
  });

  afterEach(() => {
    process.env.SITE_PASSWORD = originalPw;
    process.env.SITE_PASSWORD2 = originalPw2;
    console.error = originalConsoleError;
  });

  it("returns 401 when unauthenticated", async () => {
    const res = await bulkSectionRoute.POST(
      jsonRequest("http://localhost/api/products/bulk-section", "POST", {
        ids: ["p1"],
        section: "shoes",
      }),
    );
    assert.equal(res.status, 401);
  });

  it("returns 400 for invalid ids or invalid section", async () => {
    testContext.cookies.set("site_password", "admin-pw");

    const badIds = await bulkSectionRoute.POST(
      jsonRequest("http://localhost/api/products/bulk-section", "POST", {
        ids: [],
        section: "shoes",
      }),
    );
    assert.equal(badIds.status, 400);

    const badSection = await bulkSectionRoute.POST(
      jsonRequest("http://localhost/api/products/bulk-section", "POST", {
        ids: ["p1"],
        section: "hats-only",
      }),
    );
    assert.equal(badSection.status, 400);
  });

  it("blocks restricted user from updating products outside allowed folders", async () => {
    testContext.cookies.set("site_password", "restricted-pw");
    let updated = false;
    testContext.prisma = {
      product: {
        count: async () => 1,
        updateMany: async () => {
          updated = true;
        },
      },
    };

    const res = await bulkSectionRoute.POST(
      jsonRequest("http://localhost/api/products/bulk-section", "POST", {
        ids: ["p1", "p2"],
        section: "pants",
      }),
    );
    assert.equal(res.status, 403);
    assert.equal(updated, false);
  });

  it("updates section for valid ids and supports resetting to null", async () => {
    testContext.cookies.set("site_password", "admin-pw");
    let lastUpdateArg = null;
    testContext.prisma = {
      product: {
        updateMany: async (arg) => {
          lastUpdateArg = arg;
          return { count: 2 };
        },
      },
    };

    const res = await bulkSectionRoute.POST(
      jsonRequest("http://localhost/api/products/bulk-section", "POST", {
        ids: ["p1", "p2"],
        section: "outerwear",
      }),
    );
    assert.equal(res.status, 200);
    assert.deepEqual(lastUpdateArg, {
      where: { id: { in: ["p1", "p2"] } },
      data: { section: "outerwear" },
    });

    const resetRes = await bulkSectionRoute.POST(
      jsonRequest("http://localhost/api/products/bulk-section", "POST", {
        ids: ["p1"],
        section: null,
      }),
    );
    assert.equal(resetRes.status, 200);
    assert.deepEqual(lastUpdateArg, {
      where: { id: { in: ["p1"] } },
      data: { section: null },
    });
  });
});
