import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { testContext, resetTestContext } from "./helpers/ts-loader.mjs";

const { ensureValidToken, syncAccount, syncAllAccounts } = await import("../lib/olx/sync.ts");

describe("lib/olx/sync", () => {
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;

  beforeEach(() => {
    resetTestContext();
    console.error = () => {};
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  });

  it("ensureValidToken returns existing accessToken if not expiring soon", async () => {
    let fetchCalled = false;
    globalThis.fetch = async () => {
      fetchCalled = true;
      throw new Error("Should not refresh");
    };

    const token = await ensureValidToken({
      id: "acc-1",
      clientId: "cid",
      clientSecret: "sec",
      accessToken: "valid-token",
      refreshToken: "ref",
      tokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    assert.equal(token, "valid-token");
    assert.equal(fetchCalled, false);
  });

  it("ensureValidToken refreshes expiring token and updates prisma.olxAccount", async () => {
    let updateArgs = null;
    testContext.prisma = {
      olxAccount: {
        update: async (args) => {
          updateArgs = args;
          return {};
        },
      },
    };

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          access_token: "new-access",
          refresh_token: "new-refresh",
          expires_in: 3600,
          token_type: "bearer",
        }),
        { status: 200 }
      );

    const token = await ensureValidToken({
      id: "acc-1",
      clientId: "cid",
      clientSecret: "sec",
      accessToken: "old-access",
      refreshToken: "old-refresh",
      tokenExpiresAt: new Date(Date.now() + 60 * 1000), // expires in 1 min (< 5 min)
    });

    assert.equal(token, "new-access");
    assert.equal(updateArgs.where.id, "acc-1");
    assert.equal(updateArgs.data.accessToken, "new-access");
    assert.equal(updateArgs.data.refreshToken, "new-refresh");
  });

  it("syncAccount returns error when account is missing or inactive", async () => {
    testContext.prisma = {
      olxAccount: {
        findUnique: async () => null,
      },
    };
    assert.deepEqual(await syncAccount("missing"), {
      success: false,
      error: "Account not found or inactive",
    });

    testContext.prisma = {
      olxAccount: {
        findUnique: async () => ({ id: "acc-1", isActive: false }),
      },
    };
    assert.deepEqual(await syncAccount("acc-1"), {
      success: false,
      error: "Account not found or inactive",
    });
  });

  it("syncAccount auto-links matching product, upserts thread, deduplicates messages, and updates lastSyncAt", async () => {
    const upsertedThreads = [];
    const createdMessages = [];
    let syncedAccountUpdate = null;

    testContext.prisma = {
      olxAccount: {
        findUnique: async () => ({
          id: "acc-1",
          isActive: true,
          clientId: null,
          clientSecret: null,
          accessToken: "tok-1",
          refreshToken: null,
          tokenExpiresAt: null,
        }),
        update: async (args) => {
          syncedAccountUpdate = args;
          return {};
        },
      },
      olxThread: {
        findUnique: async () => null,
        upsert: async (args) => {
          upsertedThreads.push(args);
          return { id: "db-thread-1" };
        },
      },
      product: {
        findMany: async () => [
          {
            id: "prod-1",
            name: "Беспроводные наушники TWS",
            variants: [{ id: "var-1", pddSearchQuery: "tws earbuds" }],
          },
        ],
      },
      olxMessage: {
        findFirst: async ({ where }) =>
          where.olxMessageId === "m-existing" ? { id: "db-msg-existing" } : null,
        create: async (args) => {
          createdMessages.push(args.data);
          return args.data;
        },
      },
    };

    globalThis.fetch = async (url) => {
      if (String(url).includes("/threads/501/messages")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "m-existing", text: "Old", user_id: 1, is_from_me: false, created_at: "2026-01-01T10:00:00Z" },
              {
                id: "m-new",
                text: "Доступно?",
                user_id: 2,
                is_from_me: true,
                attachments: [{ id: 1, url: "https://img.test/1.jpg" }],
                created_at: "2026-01-01T10:05:00Z",
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (String(url).includes("/threads")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 501,
                advert_id: 9001,
                user_id: 10,
                interlocutor_id: 20,
                interlocutor_name: "Іван",
                item_title: "Продам Беспроводные наушники TWS нові",
                item_price: 899,
                unread_count: 1,
                last_message: { id: "m-new", text: "Доступно?", created_at: "2026-01-01T10:05:00Z" },
              },
            ],
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const result = await syncAccount("acc-1");
    assert.deepEqual(result, { success: true, count: 1 });

    assert.equal(upsertedThreads.length, 1);
    assert.equal(upsertedThreads[0].create.linkedProductId, "prod-1");
    assert.equal(upsertedThreads[0].create.linkedVariantId, "var-1");
    assert.equal(upsertedThreads[0].create.interlocutorName, "Іван");

    assert.equal(createdMessages.length, 1);
    assert.equal(createdMessages[0].olxMessageId, "m-new");
    assert.equal(createdMessages[0].isFromMe, true);
    assert.deepEqual(createdMessages[0].attachments, ["https://img.test/1.jpg"]);

    assert.equal(syncedAccountUpdate.where.id, "acc-1");
    assert.ok(syncedAccountUpdate.data.lastSyncAt instanceof Date);
  });

  it("syncAllAccounts runs sync for all active accounts", async () => {
    testContext.prisma = {
      olxAccount: {
        findMany: async () => [{ id: "a1" }, { id: "a2" }],
        findUnique: async () => null,
      },
    };

    const results = await syncAllAccounts();
    assert.equal(results.length, 2);
    assert.equal(results[0].status, "fulfilled");
    assert.deepEqual(results[0].value, {
      success: false,
      error: "Account not found or inactive",
    });
  });
});
