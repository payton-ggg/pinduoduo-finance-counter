import { describe, it } from "node:test";
import assert from "node:assert/strict";
import "./helpers/ts-loader.mjs";

const { SHIPPING_RATES, getShippingRatePerKg } = await import("../lib/tariffs.ts");

describe("lib/tariffs", () => {
  it("exposes expected default air and sea rates", () => {
    assert.equal(SHIPPING_RATES.air, 18.5);
    assert.equal(SHIPPING_RATES.sea, 7.3);
  });

  it("returns sea rate when shippingType is sea", () => {
    assert.equal(getShippingRatePerKg("sea"), 7.3);
    assert.equal(getShippingRatePerKg("sea", 99), 7.3);
  });

  it("returns custom rate when shippingType is custom, defaulting to 0 when falsy", () => {
    assert.equal(getShippingRatePerKg("custom", 12.4), 12.4);
    assert.equal(getShippingRatePerKg("custom", 0), 0);
    assert.equal(getShippingRatePerKg("custom", null), 0);
    assert.equal(getShippingRatePerKg("custom"), 0);
  });

  it("falls back to air rate for air, unknown, null, or undefined shippingType", () => {
    assert.equal(getShippingRatePerKg("air"), 18.5);
    assert.equal(getShippingRatePerKg("unknown"), 18.5);
    assert.equal(getShippingRatePerKg(null), 18.5);
    assert.equal(getShippingRatePerKg(undefined), 18.5);
  });
});
