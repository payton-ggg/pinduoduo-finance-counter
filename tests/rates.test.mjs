import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import "./helpers/ts-loader.mjs";

const { getExchangeRates } = await import("../lib/rates.ts");

describe("lib/rates - getExchangeRates", () => {
  const originalFetch = globalThis.fetch;
  const originalDateNow = Date.now;
  const originalConsoleError = console.error;

  beforeEach(() => {
    globalThis.cachedRates = undefined;
    globalThis.lastFetchTime = undefined;
    console.error = () => {};
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Date.now = originalDateNow;
    console.error = originalConsoleError;
  });

  it("fetches rates from Monobank primary API and caches them for 1 hour", async () => {
    let fetchCalls = 0;
    Date.now = () => 1_000_000;

    globalThis.fetch = async (url) => {
      fetchCalls += 1;
      assert.equal(url, "https://api.monobank.ua/bank/currency");
      return new Response(
        JSON.stringify([
          { currencyCodeA: 840, currencyCodeB: 980, rateSell: 41.5 },
          { currencyCodeA: 156, currencyCodeB: 980, rateCross: 5.8 },
          { currencyCodeA: 978, currencyCodeB: 980, rateSell: 45.2 },
        ]),
        { status: 200 }
      );
    };

    const first = await getExchangeRates();
    assert.deepEqual(first, { usd: 41.5, cny: 5.8, eur: 45.2 });
    assert.equal(fetchCalls, 1);

    // 30 minutes later -> still within 1h cache
    Date.now = () => 1_000_000 + 30 * 60 * 1000;
    const second = await getExchangeRates();
    assert.deepEqual(second, { usd: 41.5, cny: 5.8, eur: 45.2 });
    assert.equal(fetchCalls, 1);
  });

  it("falls back to NBU API with +2% margin when Monobank fails", async () => {
    Date.now = () => 2_000_000;

    globalThis.fetch = async (url) => {
      if (String(url).includes("monobank")) {
        return new Response("Too Many Requests", { status: 429 });
      }
      if (String(url).includes("valcode=CNY")) {
        return new Response(JSON.stringify([{ rate: 6.0 }]), { status: 200 });
      }
      if (String(url).includes("valcode=USD")) {
        return new Response(JSON.stringify([{ rate: 40.0 }]), { status: 200 });
      }
      if (String(url).includes("valcode=EUR")) {
        return new Response(JSON.stringify([{ rate: 44.0 }]), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    const rates = await getExchangeRates();
    assert.ok(Math.abs(rates.cny - 6.12) < 1e-9);
    assert.ok(Math.abs(rates.usd - 40.8) < 1e-9);
    assert.ok(Math.abs(rates.eur - 44.88) < 1e-9);
  });

  it("returns fallback rates when both Monobank and NBU fail and no cache exists", async () => {
    Date.now = () => 3_000_000;
    globalThis.fetch = async () => {
      throw new Error("Network down");
    };

    const rates = await getExchangeRates();
    assert.deepEqual(rates, { cny: 6.85, usd: 45.0, eur: 48.0 });
  });

  it("refreshes cache after 1 hour TTL expires", async () => {
    let version = 1;
    Date.now = () => 10_000_000;

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify([
          { currencyCodeA: 840, currencyCodeB: 980, rateSell: version === 1 ? 41.0 : 42.0 },
        ]),
        { status: 200 }
      );

    const first = await getExchangeRates();
    assert.equal(first.usd, 41.0);

    version = 2;
    Date.now = () => 10_000_000 + 61 * 60 * 1000;
    const second = await getExchangeRates();
    assert.equal(second.usd, 42.0);
  });
});
