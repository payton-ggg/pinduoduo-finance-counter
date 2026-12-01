import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { testContext, resetTestContext } from "./helpers/ts-loader.mjs";

const foldersRoute = await import("../app/api/folders/route.ts");
const productsRoute = await import("../app/api/products/route.ts");
const bulkArchiveRoute = await import("../app/api/products/bulk-archive/route.ts");
const bulkFolderRoute = await import("../app/api/products/bulk-folder/route.ts");
const olxWebhookRoute = await import("../app/api/olx/webhooks/route.ts");
const olxSaleRoute = await import("../app/api/olx/sale/route.ts");

function jsonRequest(url, method, body) {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("API routes behavior", () => {
  const originalPw = process.env.SITE_PASSWORD;
  const originalPw2 = process.env.SITE_PASSWORD2;
  const originalConsoleLog = console.log;
  const originalConsoleError = console.error;

  beforeEach(() => {
    resetTestContext();
    process.env.SITE_PASSWORD = "admin-pw";
    process.env.SITE_PASSWORD2 = "restricted-pw";
    console.log = () => {};
    console.error = () => {};
  });

  afterEach(() => {
    process.env.SITE_PASSWORD = originalPw;
    process.env.SITE_PASSWORD2 = originalPw2;
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
  });

  describe("/api/folders", () => {
    it("returns 401 when unauthenticated", async () => {
      const res = await foldersRoute.GET();
      assert.equal(res.status, 401);
    });

    it("filters folders for restricted role and returns all for admin", async () => {
      let capturedWhere = "unset";
      testContext.prisma = {
        folder: {
          findMany: async ({ where }) => {
            capturedWhere = where;
            return [{ id: "f1", name: "Public" }];
          },
        },
      };

      testContext.cookies.set("site_password", "restricted-pw");
      const rRes = await foldersRoute.GET();
      assert.equal(rRes.status, 200);
      assert.deepEqual(capturedWhere, { allowedForSecondPassword: true });

      testContext.cookies.set("site_password", "admin-pw");
      await foldersRoute.GET();
      assert.equal(capturedWhere, undefined);
    });

    it("prevents deleting a folder containing products and blocks restricted toggling visibility", async () => {
      testContext.cookies.set("site_password", "admin-pw");
      testContext.prisma = {
        folder: {
          findUnique: async () => ({ id: "f1", allowedForSecondPassword: true }),
          delete: async () => {
            throw new Error("Should not delete");
          },
        },
        product: {
          count: async () => 3,
        },
      };

      const delRes = await foldersRoute.DELETE(jsonRequest("http://localhost/api/folders", "DELETE", { id: "f1" }));
      assert.equal(delRes.status, 400);
      const delJson = await delRes.json();
      assert.match(delJson.error, /3 шт\./);

      testContext.cookies.set("site_password", "restricted-pw");
      const patchRes = await foldersRoute.PATCH(
        jsonRequest("http://localhost/api/folders", "PATCH", { id: "f1", allowedForSecondPassword: false })
      );
      assert.equal(patchRes.status, 403);
    });
  });

  describe("/api/products and bulk operations", () => {
    it("validates folderId and restricted folder access on POST /api/products", async () => {
      testContext.cookies.set("site_password", "restricted-pw");
      testContext.prisma = {
        folder: {
          findUnique: async ({ where }) =>
            where.id === "hidden" ? { id: "hidden", allowedForSecondPassword: false } : null,
        },
      };

      const missingFolder = await productsRoute.POST(
        jsonRequest("http://localhost/api/products", "POST", { name: "Item" })
      );
      assert.equal(missingFolder.status, 400);

      const deniedFolder = await productsRoute.POST(
        jsonRequest("http://localhost/api/products", "POST", { name: "Item", folderId: "hidden" })
      );
      assert.equal(deniedFolder.status, 403);
    });

    it("bulk-archive checks restricted access before updating", async () => {
      testContext.cookies.set("site_password", "restricted-pw");
      let updated = false;
      testContext.prisma = {
        product: {
          count: async () => 1, // only 1 of 2 allowed
          updateMany: async () => {
            updated = true;
            return { count: 2 };
          },
        },
      };

      const denied = await bulkArchiveRoute.POST(
        jsonRequest("http://localhost/api/products/bulk-archive", "POST", {
          ids: ["p1", "p2"],
          archive: true,
        })
      );
      assert.equal(denied.status, 403);
      assert.equal(updated, false);
    });

    it("bulk-folder moves products when admin provides valid ids and existing folder", async () => {
      testContext.cookies.set("site_password", "admin-pw");
      let updateArgs = null;
      testContext.prisma = {
        folder: {
          findUnique: async () => ({ id: "f-dest", allowedForSecondPassword: false }),
        },
        product: {
          updateMany: async (args) => {
            updateArgs = args;
            return { count: 2 };
          },
        },
      };

      const res = await bulkFolderRoute.POST(
        jsonRequest("http://localhost/api/products/bulk-folder", "POST", {
          ids: ["p1", "p2"],
          folderId: "f-dest",
        })
      );
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { success: true });
      assert.deepEqual(updateArgs, {
        where: { id: { in: ["p1", "p2"] } },
        data: { folderId: "f-dest" },
      });
    });
  });

  describe("/api/olx/webhooks", () => {
    it("looks up thread scoped by account olxUserId, detects isFromMe, and skips unread increment", async () => {
      let createdMessage = null;
      let threadUpdate = null;

      testContext.prisma = {
        olxAccount: {
          findFirst: async ({ where }) => {
            assert.equal(where.olxUserId, "seller-42");
            return { id: "acc-db-1", olxUserId: "seller-42" };
          },
        },
        olxThread: {
          findFirst: async ({ where, include }) => {
            assert.equal(where.accountId, "acc-db-1");
            assert.equal(where.olxThreadId, "th-900");
            assert.deepEqual(include, { account: true });
            return { id: "thread-db-1", account: { olxUserId: "seller-42" } };
          },
          update: async (args) => {
            threadUpdate = args;
            return {};
          },
        },
        olxMessage: {
          findFirst: async () => null,
          create: async (args) => {
            createdMessage = args.data;
            return args.data;
          },
        },
      };

      const res = await olxWebhookRoute.POST(
        jsonRequest("http://localhost/api/olx/webhooks", "POST", {
          event: "message.created",
          user_id: "seller-42",
          data: {
            thread_id: "th-900",
            id: "msg-77",
            user_id: "seller-42",
            text: "Відправлено!",
            created_at: "2026-05-01T12:00:00Z",
          },
        })
      );

      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { received: true });
      assert.equal(createdMessage.isFromMe, true);
      assert.equal(createdMessage.isRead, true);
      assert.equal(threadUpdate.data.unreadCount, undefined);
      assert.equal(threadUpdate.data.lastMessageText, "Відправлено!");
    });

    it("increments unreadCount for incoming buyer messages", async () => {
      let threadUpdate = null;
      let createdMessage = null;

      testContext.prisma = {
        olxAccount: {
          findFirst: async () => null,
        },
        olxThread: {
          findFirst: async () => ({ id: "thread-db-2", account: { olxUserId: "seller-42" } }),
          update: async (args) => {
            threadUpdate = args;
            return {};
          },
        },
        olxMessage: {
          findFirst: async () => null,
          create: async (args) => {
            createdMessage = args.data;
            return args.data;
          },
        },
      };

      const res = await olxWebhookRoute.POST(
        jsonRequest("http://localhost/api/olx/webhooks", "POST", {
          event: "message.created",
          data: {
            thread_id: "th-901",
            id: "msg-88",
            user_id: "buyer-99",
            text: "Ще актуально?",
          },
        })
      );

      assert.equal(res.status, 200);
      assert.equal(createdMessage.isFromMe, false);
      assert.equal(createdMessage.isRead, false);
      assert.deepEqual(threadUpdate.data.unreadCount, { increment: 1 });
    });
  });

  describe("/api/olx/sale", () => {
    it("requires auth and productId/amount", async () => {
      const unauth = await olxSaleRoute.POST(
        jsonRequest("http://localhost/api/olx/sale", "POST", { productId: "p1", amount: 500 })
      );
      assert.equal(unauth.status, 401);

      testContext.cookies.set("site_password", "admin-pw");
      const bad = await olxSaleRoute.POST(
        jsonRequest("http://localhost/api/olx/sale", "POST", { productId: "p1" })
      );
      assert.equal(bad.status, 400);
    });

    it("creates income, increments variant sellsCount, and appends sale note to thread", async () => {
      testContext.cookies.set("site_password", "admin-pw");
      let createdIncome = null;
      let variantUpdate = null;
      let threadUpdate = null;

      testContext.prisma = {
        income: {
          create: async ({ data }) => {
            createdIncome = data;
            return { id: "inc-1", ...data };
          },
        },
        variant: {
          findFirst: async () => ({ id: "var-first" }),
          findUnique: async () => ({ sellsCount: 4 }),
          update: async (args) => {
            variantUpdate = args;
            return {};
          },
        },
        olxThread: {
          findUnique: async () => ({ id: "th-1", buyerNotes: "Первый контакт" }),
          update: async (args) => {
            threadUpdate = args;
            return {};
          },
        },
      };

      const res = await olxSaleRoute.POST(
        jsonRequest("http://localhost/api/olx/sale", "POST", {
          threadId: "th-1",
          productId: "prod-1",
          amount: 1250,
          quantity: 2,
          note: "OLX Доставка",
        })
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.saleAmount, 1250);
      assert.equal(body.quantity, 2);

      assert.deepEqual(createdIncome, { productId: "prod-1", amount: 1250 });
      assert.deepEqual(variantUpdate, {
        where: { id: "var-first" },
        data: { sellsCount: 6 },
      });
      assert.equal(threadUpdate.where.id, "th-1");
      assert.equal(threadUpdate.data.linkedProductId, "prod-1");
      assert.equal(threadUpdate.data.linkedVariantId, "var-first");
      assert.match(threadUpdate.data.buyerNotes, /^Первый контакт\n✅ Продажа: 1250 грн \(2 шт\.\) \[.+\] — OLX Доставка$/);
    });
  });
});
