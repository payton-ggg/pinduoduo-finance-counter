import fs from "node:fs";
import path from "node:path";
import { createRequire, registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const PROJECT_ROOT = process.cwd();
const VIRTUAL_PREFIX = "mock-virtual://";

// Shared mutable test doubles controllable per test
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

function resolveFileCandidate(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.js`,
    `${basePath}.mjs`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
    path.join(basePath, "index.js"),
    path.join(basePath, "index.mjs"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

let registered = false;

export function ensureTsLoader() {
  if (registered) return;
  registered = true;

  globalThis.__TEST_CONTEXT__ = testContext;

  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "next/headers") {
        return {
          shortCircuit: true,
          url: `${VIRTUAL_PREFIX}next/headers`,
        };
      }

      if (specifier === "next/server") {
        return {
          shortCircuit: true,
          url: `${VIRTUAL_PREFIX}next/server`,
        };
      }

      if (specifier === "@/lib/prisma") {
        return {
          shortCircuit: true,
          url: `${VIRTUAL_PREFIX}lib/prisma`,
        };
      }

      if (specifier.startsWith("@/")) {
        const target = path.join(PROJECT_ROOT, specifier.slice(2));
        const resolved = resolveFileCandidate(target);
        if (resolved) {
          return {
            shortCircuit: true,
            url: pathToFileURL(resolved).href,
          };
        }
      }

      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        context.parentURL?.startsWith("file://")
      ) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const target = path.resolve(parentDir, specifier);
        const resolved = resolveFileCandidate(target);
        if (resolved) {
          return {
            shortCircuit: true,
            url: pathToFileURL(resolved).href,
          };
        }
      }

      return nextResolve(specifier, context);
    },

    load(url, context, nextLoad) {
      if (url === `${VIRTUAL_PREFIX}next/headers`) {
        return {
          shortCircuit: true,
          format: "module",
          source: `
            export async function cookies() {
              const ctx = globalThis.__TEST_CONTEXT__;
              if (ctx.cookieError) {
                throw ctx.cookieError;
              }
              return {
                get(name) {
                  return ctx.cookies.has(name)
                    ? { name, value: ctx.cookies.get(name) }
                    : undefined;
                },
              };
            }
          `,
        };
      }

      if (url === `${VIRTUAL_PREFIX}next/server`) {
        return {
          shortCircuit: true,
          format: "module",
          source: `
            export class NextResponse extends Response {
              constructor(body, init) {
                super(body, init);
                const cookieStore = new Map();
                this.cookies = {
                  set(name, value, options = {}) {
                    cookieStore.set(name, { name, value, ...options });
                  },
                  get(name) {
                    return cookieStore.get(name);
                  },
                  getAll() {
                    return Array.from(cookieStore.values());
                  },
                };
              }

              static json(data, init = {}) {
                const headers = new Headers(init.headers || {});
                if (!headers.has("content-type")) {
                  headers.set("content-type", "application/json");
                }
                return new NextResponse(JSON.stringify(data), {
                  ...init,
                  headers,
                });
              }
            }

            export class NextRequest extends Request {}
          `,
        };
      }

      if (url === `${VIRTUAL_PREFIX}lib/prisma`) {
        return {
          shortCircuit: true,
          format: "module",
          source: `
            export const prisma = new Proxy(
              {},
              {
                get(_target, prop) {
                  return globalThis.__TEST_CONTEXT__.prisma[prop];
                },
              }
            );
          `,
        };
      }

      if (url.startsWith("file://") && (url.endsWith(".ts") || url.endsWith(".tsx"))) {
        const filePath = fileURLToPath(url);
        const source = fs.readFileSync(filePath, "utf8");
        const { outputText } = ts.transpileModule(source, {
          fileName: filePath,
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            jsx: ts.JsxEmit.ReactJSX,
            esModuleInterop: true,
          },
        });
        return {
          shortCircuit: true,
          format: "module",
          source: outputText,
        };
      }

      return nextLoad(url, context);
    },
  });
}

ensureTsLoader();
