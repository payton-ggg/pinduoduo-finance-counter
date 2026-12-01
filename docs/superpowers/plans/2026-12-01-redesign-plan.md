# Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement the complete UI/UX redesign of China Manager per the Figma concept while keeping all existing business logic, auth, themes, and tests intact.

**Architecture:** Extract shared financial math into `lib/product-finance.ts` (TDD), build a persistent `AppShell` + `Sidebar` layout, add a transactional `POST /api/products/[id]/sale` endpoint + `QuickSaleModal`, redesign the Home dashboard (`Summary`, `ProductCard`, `ProductListItem`, `DashboardClient`), build the unified Product page (`ProductPageClient`, `/product/[id]/overview` redirect), and align `/olx`, `/calculator`, `/product`, `/compare`, and `LoginScreen` with the new shell and surface tokens.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma, Lucide React, `@dnd-kit/sortable`, `next-themes`, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-01-redesign-design.md`

---

### Task 1: Shared Financial & Formatting Utilities (`lib/product-finance.ts`)
- **Files:** Create `lib/product-finance.ts`, `tests/product-finance.test.mjs`
- **Steps:** Write failing tests for unit cost, OLX net price (`3% + 30 ₴` default & custom flat), product totals, payback %, break-even units needed, expense breakdown %, folder color mapping, and Russian pluralization helpers; verify RED; implement minimal clean functions; verify GREEN.

### Task 2: Quick Sale API (`app/api/products/[id]/sale/route.ts`) & Screenshot Prefill Support
- **Files:** Create `app/api/products/[id]/sale/route.ts`, `tests/sale-api.test.mjs`
- **Steps:** Write failing tests verifying `getAuthRole`, restricted folder check, positive amount/quantity validation, and transactional `Income.create` + `Variant.update`; verify RED; implement route; verify GREEN.

### Task 3: Design Tokens & Theme Setup (`app/globals.css`, `app/layout.tsx`, `components/ui/mode-toggle.tsx`)
- **Files:** Modify `app/globals.css`, `app/layout.tsx`, `components/ui/mode-toggle.tsx`
- **Steps:** Add Figma semantic CSS variables (`--bg-app`, `--panel`, `--surface`, `--surface-2`, `--surface-3`, `--fg`, `--muted-fg`, `--subtle-fg`, `--border-subtle`, `--success`, `--warning`) across `:root`, `.dark`, `.modern`, `.fresh-sky`, `.green`; add `fresh-sky` to `ThemeProvider`; ensure `Geist` + `Geist_Mono` variables work seamlessly.

### Task 4: AppShell, Sidebar & Global Ctrl+K Search (`components/layout/AppShell.tsx`, `Sidebar.tsx`, `CommandSearchModal.tsx`)
- **Files:** Create `components/layout/AppShell.tsx`, `components/layout/Sidebar.tsx`, `components/layout/CommandSearchModal.tsx`, `components/layout/folder-colors.ts`
- **Steps:** Build responsive sidebar matching Figma (`China Manager`, `Ctrl K` search, 5 nav links with live counts, `ПАПКИ` with color dots + guest visibility icon + count + DnD + context actions, `Гостевой доступ` card, 4-dot theme picker, profile footer).

### Task 5: Quick Sale Modal & Screenshot Import Modal (`components/product/QuickSaleModal.tsx`, `components/dashboard/ScreenshotImportModal.tsx`)
- **Files:** Create `components/product/QuickSaleModal.tsx`, `components/dashboard/ScreenshotImportModal.tsx`
- **Steps:** Implement 1-click / editable sale recording modal and dashboard screenshot AI import modal (paste `Ctrl+V` or upload -> `/api/upload` -> `/api/ai/parse-image` -> navigate to `/product?fromScreenshot=1`).

### Task 6: Redesigned Dashboard (`Summary.tsx`, `ProductCard.tsx`, `ProductListItem.tsx`, `ProductGrid.tsx`, `DashboardClient.tsx`, `app/page.tsx`)
- **Files:** Modify `components/dashboard/Summary.tsx`, `ProductCard.tsx`, `ProductGrid.tsx`, `DashboardClient.tsx`, `PriceManagementModal.tsx`, `app/page.tsx`; Create `components/dashboard/ProductListItem.tsx`
- **Steps:** Implement the 3 KPI cards, unified toolbar (Active/Archive, folder dropdown, single sort menu, grid/list toggle), redesigned ProductCard & List row, bulk selection bar when checked, and sidebar integration.

### Task 7: Unified Product Page (`/product/[id]`, `/product/[id]/overview` redirect, `/product`, `/product/[id]/compare`)
- **Files:** Modify `components/product/ProductPageClient.tsx`, `components/product/ProductForm.tsx`, `app/product/[id]/page.tsx`, `app/product/[id]/overview/page.tsx`, `app/product/page.tsx`, `app/product/[id]/compare/page.tsx`
- **Steps:** Implement unified Figma product page (breadcrumbs, single action row, photo gallery + thumbnails + add photo, 4 stat cards, payback + break-even hint, profit forecast, expense breakdown bar, versions table with `+` quick sale, sales history + OLX chat link, details card, inline edit toggle, PNG export in `⋯`, redirect from `/overview` keeping existing tests green).

### Task 8: Secondary Pages Alignment (`/olx`, `/calculator`, `LoginScreen`) & Final Verification
- **Files:** Modify `app/olx/page.tsx`, `components/olx/OlxHub.tsx`, `app/calculator/page.tsx`, `components/calculator/CalculatorClient.tsx`, `components/auth/LoginScreen.tsx`
- **Steps:** Wrap `/olx` and `/calculator` in `AppShell`, polish surfaces/tokens on `LoginScreen`, run full `node --test tests/*.test.mjs`, TypeScript check (`npx tsc --noEmit`), and production build (`npm run build`).
