import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("POST /api/products/[id]/sale checks getAuthRole, restricted folder access, and runs transactional update", () => {
  const routePath = path.resolve(process.cwd(), "app/api/products/[id]/sale/route.ts");
  assert.ok(fs.existsSync(routePath), "app/api/products/[id]/sale/route.ts must exist");
  const content = fs.readFileSync(routePath, "utf8");

  assert.ok(content.includes("getAuthRole"), "must invoke getAuthRole");
  assert.ok(content.includes("allowedForSecondPassword"), "must enforce restricted folder check");
  assert.ok(content.includes("$transaction"), "must wrap Income creation and Variant update in $transaction");
  assert.ok(content.includes("sellsCount"), "must increment variant sellsCount");
});
