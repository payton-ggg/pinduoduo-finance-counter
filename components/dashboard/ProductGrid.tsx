"use client";

import Link from "next/link";
import { ProductCard, type ProductUI } from "./ProductCard";
import { ProductListItem } from "./ProductListItem";
import type { SortKey } from "@/lib/sorting";
import type { ProductSectionKey } from "@/lib/sections";

type ProductGridProps = {
  products: ProductUI[];
  viewMode?: "grid" | "list";
  selectedIds?: Set<string | number>;
  onToggle?: (id: string | number) => void;
  onCopy?: (product: ProductUI) => void;
  onQuickSale?: (product: ProductUI) => void;
  onArchiveToggle?: (product: ProductUI) => void;
  onDelete?: (product: ProductUI) => void;
  onSectionChange?: (
    product: ProductUI,
    section: ProductSectionKey | null,
  ) => void;
  globalRate?: number;
  activeSortKey?: SortKey;
  folderColorMap?: Map<string, string>;
};

export function ProductGrid({
  products,
  viewMode = "grid",
  selectedIds,
  onToggle,
  onCopy,
  onQuickSale,
  onArchiveToggle,
  onDelete,
  onSectionChange,
  globalRate,
  activeSortKey,
  folderColorMap,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[var(--border-subtle)] bg-[var(--surface)]/40 py-14 text-center space-y-1.5">
        <p className="text-[14px] font-medium text-foreground">
          Товары не найдены
        </p>
        <p className="text-[12px] text-[var(--subtle-fg)]">
          Измените фильтр папки, поисковый запрос или добавьте новый товар
        </p>
      </div>
    );
  }

  if (viewMode === "list") {
    return (
      <div className="flex flex-col gap-2">
        {products.map((p) => (
          <Link
            href={`/product/${p.id}`}
            prefetch={false}
            key={p.id}
            className="block"
          >
            <ProductListItem
              product={p}
              isSelected={selectedIds ? selectedIds.has(p.id) : false}
              onToggle={onToggle ? () => onToggle(p.id) : undefined}
              onCopy={onCopy}
              onQuickSale={onQuickSale}
              onArchiveToggle={onArchiveToggle}
              onDelete={onDelete}
              onSectionChange={onSectionChange}
              globalRate={globalRate}
              folderColor={p.folderId ? folderColorMap?.get(p.folderId) : undefined}
            />
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {products.map((p) => (
        <Link
          href={`/product/${p.id}`}
          prefetch={false}
          key={p.id}
          className="block h-full"
        >
          <ProductCard
            product={p}
            isSelected={selectedIds ? selectedIds.has(p.id) : false}
            onToggle={onToggle ? () => onToggle(p.id) : undefined}
            onCopy={onCopy}
            onQuickSale={onQuickSale}
            onArchiveToggle={onArchiveToggle}
            onDelete={onDelete}
            onSectionChange={onSectionChange}
            globalRate={globalRate}
            activeSortKey={activeSortKey}
            folderColor={p.folderId ? folderColorMap?.get(p.folderId) : undefined}
          />
        </Link>
      ))}
    </div>
  );
}
