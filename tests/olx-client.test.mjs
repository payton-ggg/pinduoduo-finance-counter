import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import "./helpers/ts-loader.mjs";

const { OlxApiClient, OLX_AUTH_URL, OLX_TOKEN_URL, OLX_BASE_URL } = await import(
  "../lib/olx/client.ts"
);

describe("lib/olx/client - OlxApiClient", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("builds OAuth authorization URL with default and custom scope/state", () => {
    const defaultUrl = new URL(
      OlxApiClient.getAuthorizationUrl({
        clientId: "cid-1",
        redirectUri: "https://app.test/callback",
      })
    );
    assert.equal(`${defaultUrl.origin}${defaultUrl.pathname}`, OLX_AUTH_URL);
    assert.equal(defaultUrl.searchParams.get("client_id"), "cid-1");
    assert.equal(defaultUrl.searchParams.get("response_type"), "code");
    assert.equal(defaultUrl.searchParams.get("redirect_uri"), "https://app.test/callback");
    assert.equal(defaultUrl.searchParams.get("scope"), "read write v2");
    assert.equal(defaultUrl.searchParams.get("state"), null);

    const customUrl = new URL(
      OlxApiClient.getAuthorizationUrl({
        clientId: "cid-2",
        redirectUri: "https://app.test/cb",
        state: "acc-99",
        scope: "v2 read",
      })
    );
    assert.equal(customUrl.searchParams.get("state"), "acc-99");
    assert.equal(customUrl.searchParams.get("scope"), "v2 read");
  });

  it("exchanges code and refreshes tokens via OLX_TOKEN_URL", async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init, body: JSON.parse(init.body) });
      return new Response(
        JSON.stringify({ access_token: "tok", refresh_token: "ref", expires_in: 3600, token_type: "bearer" }),
        { status: 200 }
      );
    };

    const exchanged = await OlxApiClient.exchangeCodeForTokens({
      clientId: "c1",
      clientSecret: "s1",
      code: "auth-code",
      redirectUri: "https://app.test/cb",
    });
    assert.equal(exchanged.access_token, "tok");
    assert.equal(calls[0].url, OLX_TOKEN_URL);
    assert.equal(calls[0].body.grant_type, "authorization_code");
    assert.equal(calls[0].body.code, "auth-code");

    await OlxApiClient.refreshAccessToken({
      clientId: "c1",
      clientSecret: "s1",
      refreshToken: "old-ref",
    });
    assert.equal(calls[1].body.grant_type, "refresh_token");
    assert.equal(calls[1].body.refresh_token, "old-ref");
  });

  it("throws descriptive error when token exchange or getThreads fails", async () => {
    globalThis.fetch = async () => new Response("invalid_grant", { status: 400 });

    await assert.rejects(
      () =>
        OlxApiClient.exchangeCodeForTokens({
          clientId: "c1",
          clientSecret: "s1",
          code: "bad",
          redirectUri: "https://app.test/cb",
        }),
      /OLX Token exchange failed \(400\): invalid_grant/
    );

    await assert.rejects(
      () => OlxApiClient.getThreads("tok"),
      /OLX getThreads failed \(400\): invalid_grant/
    );
  });

  it("requests getThreads and getThreadMessages with query params and Bearer header", async () => {
    const requests = [];
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), headers: init.headers, method: init.method });
      return new Response(JSON.stringify({ data: [{ id: 101 }] }), { status: 200 });
    };

    const threads = await OlxApiClient.getThreads("secret-tok", {
      offset: 10,
      limit: 25,
      advertId: "adv-5",
    });
    assert.deepEqual(threads, [{ id: 101 }]);
    assert.equal(
      requests[0].url,
      `${OLX_BASE_URL}/api/partner/threads?offset=10&limit=25&advert_id=adv-5`
    );
    assert.equal(requests[0].headers.Authorization, "Bearer secret-tok");
    assert.equal(requests[0].headers.Version, "2.0");

    const messages = await OlxApiClient.getThreadMessages("secret-tok", 77, {
      offset: 0,
      limit: 50,
    });
    assert.deepEqual(messages, [{ id: 101 }]);
    assert.equal(
      requests[1].url,
      `${OLX_BASE_URL}/api/partner/threads/77/messages?offset=0&limit=50`
    );
  });

  it("sends messages and returns false/null safely on markThreadAsRead and getAdvert failures", async () => {
    globalThis.fetch = async (url, init) => {
      if (String(url).endsWith("/messages")) {
        assert.equal(init.method, "POST");
        assert.deepEqual(JSON.parse(init.body), { text: "Hello", attachments: [] });
        return new Response(JSON.stringify({ data: { id: 555, text: "Hello" } }), { status: 200 });
      }
      throw new Error("Network failure");
    };

    const sent = await OlxApiClient.sendMessage("tok", "t1", { text: "Hello" });
    assert.deepEqual(sent, { id: 555, text: "Hello" });

    assert.equal(await OlxApiClient.markThreadAsRead("tok", "t1"), false);
    assert.equal(await OlxApiClient.getAdvert("tok", "a1"), null);
  });
});
