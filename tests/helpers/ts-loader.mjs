import * as nodeModule from "node:module";
import { resolve, load } from "./ts-loader-hooks.mjs";

export const testContext = {
  cookies: new Map(),
  cookieError: null,
  prisma: {},
};

export function resetTestContext() {
  testContext.cookies.clear();
  testContext.cookieError = null;
  testContext.prisma = {};
}

let registered = false;

export function ensureTsLoader() {
  if (registered) return;
  registered = true;

  globalThis.__TEST_CONTEXT__ = testContext;

  if (typeof nodeModule.registerHooks === "function") {
    nodeModule.registerHooks({ resolve, load });
  } else if (typeof nodeModule.register === "function") {
    nodeModule.register("./ts-loader-hooks.mjs", import.meta.url);
  }
}

ensureTsLoader();
