import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { testContext, resetTestContext } from "./helpers/ts-loader.mjs";

const { getAuthRole } = await import("../lib/auth.ts");
const { POST: loginPost, DELETE: logoutDelete } = await import("../app/api/auth/route.ts");

describe("lib/auth - getAuthRole", () => {
  const originalPw = process.env.SITE_PASSWORD;
  const originalPw2 = process.env.SITE_PASSWORD2;
  const originalConsoleError = console.error;

  beforeEach(() => {
    resetTestContext();
    process.env.SITE_PASSWORD = "admin-secret";
    process.env.SITE_PASSWORD2 = "restricted-secret";
    console.error = () => {};
  });

  afterEach(() => {
    process.env.SITE_PASSWORD = originalPw;
    process.env.SITE_PASSWORD2 = originalPw2;
    console.error = originalConsoleError;
  });

  it("returns null when site_password cookie is absent", async () => {
    assert.equal(await getAuthRole(), null);
  });

  it("returns admin when site_password matches SITE_PASSWORD", async () => {
    testContext.cookies.set("site_password", "admin-secret");
    assert.equal(await getAuthRole(), "admin");
  });

  it("returns restricted when site_password matches SITE_PASSWORD2", async () => {
    testContext.cookies.set("site_password", "restricted-secret");
    assert.equal(await getAuthRole(), "restricted");
  });

  it("returns null when site_password is invalid or cookies() throws", async () => {
    testContext.cookies.set("site_password", "wrong");
    assert.equal(await getAuthRole(), null);

    testContext.cookieError = new Error("No request context");
    assert.equal(await getAuthRole(), null);
  });
});

describe("app/api/auth/route", () => {
  const originalPw = process.env.SITE_PASSWORD;
  const originalPw2 = process.env.SITE_PASSWORD2;

  beforeEach(() => {
    process.env.SITE_PASSWORD = "admin-secret";
    process.env.SITE_PASSWORD2 = "restricted-secret";
  });

  afterEach(() => {
    process.env.SITE_PASSWORD = originalPw;
    process.env.SITE_PASSWORD2 = originalPw2;
  });

  it("returns 500 when SITE_PASSWORD is not configured", async () => {
    delete process.env.SITE_PASSWORD;
    const req = new Request("http://localhost/api/auth", {
      method: "POST",
      body: JSON.stringify({ password: "any" }),
    });
    const res = await loginPost(req);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: "Server misconfiguration" });
  });

  it("authenticates admin and restricted roles and sets httpOnly cookie", async () => {
    const adminReq = new Request("http://localhost/api/auth", {
      method: "POST",
      body: JSON.stringify({ password: "admin-secret" }),
    });
    const adminRes = await loginPost(adminReq);
    assert.equal(adminRes.status, 200);
    assert.deepEqual(await adminRes.json(), { ok: true, role: "admin" });
    const adminCookie = adminRes.cookies.get("site_password");
    assert.equal(adminCookie.value, "admin-secret");
    assert.equal(adminCookie.httpOnly, true);
    assert.equal(adminCookie.sameSite, "strict");

    const restrictedReq = new Request("http://localhost/api/auth", {
      method: "POST",
      body: JSON.stringify({ password: "restricted-secret" }),
    });
    const restrictedRes = await loginPost(restrictedReq);
    assert.equal(restrictedRes.status, 200);
    assert.deepEqual(await restrictedRes.json(), { ok: true, role: "restricted" });
  });

  it("returns 401 on wrong password and clears cookie on DELETE", async () => {
    const badReq = new Request("http://localhost/api/auth", {
      method: "POST",
      body: JSON.stringify({ password: "nope" }),
    });
    const badRes = await loginPost(badReq);
    assert.equal(badRes.status, 401);
    assert.equal((await badRes.json()).ok, false);

    const delRes = await logoutDelete();
    assert.equal(delRes.status, 200);
    assert.deepEqual(await delRes.json(), { ok: true });
    const clearedCookie = delRes.cookies.get("site_password");
    assert.equal(clearedCookie.value, "");
    assert.equal(clearedCookie.maxAge, 0);
  });
});
