# Redesign Design Document — China Manager

**Date:** 2026-12-01  
**Figma Concept:** https://www.figma.com/design/7uT0tt9Jx25905SD7kngeI  
**Goal:** Redesign the UI/UX of China Manager to match the Figma concept (sidebar navigation, 3 KPI cards, unified toolbar with grid/list views, redesigned product cards with quick sale, and unified product page) while preserving 100% of the existing business logic, API contracts, auth roles (`admin` / `restricted`), and theme support.

## Architecture & Key Calls

1. **No Breaking DB Changes:** Keep `prisma/schema.prisma` unchanged so existing production/local data works immediately with zero migration risk. Variant rows display `Версия N` plus `pddSearchQuery` (if set) and shipping/weight metadata.
2. **Shared Financial Calculations (`lib/product-finance.ts`):** Centralize product & variant calculations (cost UAH, shipping UAH, OLX net price `priceInUA * 0.97 - (commissionFlat ?? 30)`, markup %, ROI %, payback %, break-even units, expense breakdown) so dashboard, product cards, product page, and unit tests share one source of truth.
3. **Quick Sale Flow (`POST /api/products/[id]/sale` + `QuickSaleModal`):** Clicking `+ Продажа` on a card, `+` on a variant row, or `Отметить продажу` on the product page opens a compact confirmation modal pre-filled with the variant, `netPrice`, and `quantity = 1` (allowing 1-click submit or manual price adjustment). Submits inside a Prisma transaction: creates an `Income` record and increments `variant.sellsCount`.
4. **Themes & Tokens (`app/globals.css` + `app/layout.tsx`):** Preserve `dark`, `modern`, `fresh-sky`, `green` (plus `light` fallback), adding semantic surface tokens (`--bg-app`, `--panel`, `--surface`, `--surface-2`, `--surface-3`, `--fg`, `--muted-fg`, `--subtle-fg`, `--border-subtle`, `--success`, `--warning`) mapped cleanly for each theme.
5. **App Shell & Sidebar (`components/layout/AppShell.tsx`, `Sidebar.tsx`):** Persistent 248px sidebar on desktop + responsive slide-over drawer on mobile, wrapping `/`, `/product`, `/product/[id]`, `/product/[id]/compare`, `/olx`, and `/calculator`.
   - `Ctrl+K` / `Cmd+K` global search (filters inline on `/` or opens Quick Search dialog on subpages).
   - Folders list with deterministic color dots, "Видно гостю" (`Users`) badge, product count, DnD reordering (`@dnd-kit/sortable`), and hover `⋯` actions (rename, toggle guest visibility, delete).
   - Bottom guest-access toggle (`hideLockedFolders`), 4-dot theme switcher (`dark`, `modern`, `fresh-sky`, `green`), and profile footer with logout.
6. **Dashboard (`/`):**
   - Header with live CNY/USD rates, `Управление ценами`, `Импорт со скриншота` (triggers upload/paste AI parse flow -> `/product`), and `+ Добавить товар`.
   - 3 KPI cards: `Вложено в товар` (with payback progress bar and optional break-even plan popover, no red negative), `Прибыль` (`Фактическая` clamped at `max(0, income - spent)` + `Прогноз, чистыми` + ROI badge), and `Склад` (`Продано`, `Без цены продажи` clickable to open `PriceManagementModal`, and multi-segment colored folder distribution bar).
   - Unified toolbar: `Активные` / `Архив` switch, folder dropdown, sort dropdown (collapsing all 6 sort keys + direction), and Grid/List toggle.
   - Product card checkboxes start unchecked so KPI reflects all filtered products by default; checking 1+ cards scopes KPI to selected cards and reveals bulk actions (`В архив`, `В папку`, `Сбросить`).
7. **Unified Product Page (`/product/[id]`):**
   - Combines previous `/product/[id]` and `/product/[id]/overview`. `/product/[id]/overview` redirects to `/product/[id]` while keeping `folder?.allowedForSecondPassword` safety and keeping `ProductOverviewClient.tsx` test compatibility.
   - Breadcrumbs + single action bar (`Исследовать ▾` [OLX / PDD], `Редактировать`, `Отметить продажу`, `⋯` [Копировать, Сравнить, Сохранить фото, В архив, Удалить]).
   - Gallery (`340px` + thumbnails + `+` add image) + 4 headline stats + Payback card with break-even hint + Profit forecast card + Expense structure bar.
   - Versions table with per-row `+` quick sale button and footer `+ Новая версия`.
   - Bottom row: Sales history (`Income` entries + empty state with `Отметить продажу` & `Открыть OLX-чат`) and `Детали` card.
