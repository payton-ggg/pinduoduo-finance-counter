"use client";

import { memo, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Image as ImageIcon, Layers, MoreHorizontal, Plus, Copy, Archive, Trash2, PackageOpen, User, Tag } from "lucide-react";
import { computeCardDisplay, type ProductUI } from "./ProductCard";
import { formatUAH, getFolderColor } from "@/lib/product-finance";
import {
  PRODUCT_SECTIONS,
  getEffectiveSection,
  getSectionMeta,
  type ProductSectionKey,
} from "@/lib/sections";
import { SectionIcon } from "./SectionIcon";

interface ProductListItemProps {
  product: ProductUI;
  isSelected?: boolean;
  onToggle?: () => void;
  onCopy?: (product: ProductUI) => void;
  onQuickSale?: (product: ProductUI) => void;
  onArchiveToggle?: (product: ProductUI) => void;
  onDelete?: (product: ProductUI) => void;
  onSectionChange?: (
    product: ProductUI,
    section: ProductSectionKey | null,
  ) => void;
  globalRate?: number;
  folderColor?: string;
}

export const ProductListItem = memo(function ProductListItem({
  product,
  isSelected = false,
  onToggle,
  onCopy,
  onQuickSale,
  onArchiveToggle,
  onDelete,
  onSectionChange,
  globalRate,
  folderColor,
}: ProductListItemProps) {
  const [imgError, setImgError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      setSectionMenuOpen(false);
      return;
    }
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  const d = computeCardDisplay(product, globalRate);
  const dotColor = folderColor || getFolderColor(product.folderId);
  const showPlaceholder = d.isPlaceholder || imgError;
  const effectiveSection = getEffectiveSection(product);
  const sectionMeta = getSectionMeta(effectiveSection);

  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className={`rounded-md border bg-(--surface) px-3.5 py-3 flex items-center gap-3.5 transition-colors ${
        isSelected
          ? "border-(--primary) ring-1 ring-(--primary)/30"
          : "border-(--border-subtle) hover:border-(--primary)/40"
      }`}
    >
      {onToggle && (
        <button
          type="button"
          onClick={(e) => {
            stop(e);
            onToggle();
          }}
          className={`size-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            isSelected
              ? "bg-(--primary) border-(--primary) text-(--primary-foreground)"
              : "bg-(--surface-2) border-(--border-subtle) text-transparent hover:border-(--muted-fg)"
          }`}
        >
          <Check className="size-3 stroke-[2.5]" />
        </button>
      )}

      {/* Thumb */}
      <div className="relative size-12 rounded-[9px] bg-(--surface-2) border border-(--border-subtle) overflow-hidden shrink-0 flex items-center justify-center">
        {!showPlaceholder ? (
          <Image
            src={product.img}
            alt={product.name}
            fill
            sizes="48px"
            className="object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <ImageIcon className="size-4 text-(--subtle-fg)" />
        )}
      </div>

      {/* Title & folder */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="text-[14px] font-semibold text-foreground truncate">
            {product.name}
          </h3>
          {product.variantCount > 1 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-(--surface-2) text-[10px] text-(--muted-fg) shrink-0">
              <Layers className="size-2.5" />
              {product.variantCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[12px] text-(--muted-fg) mt-0.5">
          <span
            className="size-1.5 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
          />
          <span className="truncate">{product.folderName || "Без папки"}</span>
          {sectionMeta && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-(--surface-2) border border-(--border-subtle) text-[10px] font-medium text-(--muted-fg) shrink-0">
              <SectionIcon
                section={sectionMeta.key}
                className="size-2.5"
                style={{ color: sectionMeta.color }}
              />
              <span>{sectionMeta.label}</span>
            </span>
          )}
        </div>
      </div>

      {/* Cost */}
      <div className="hidden sm:block w-28 shrink-0">
        <p className="text-[11px] text-(--subtle-fg)">Себестоимость</p>
        <p className="font-mono-num text-[13px] font-semibold text-foreground">
          {formatUAH(Math.round(d.unitCostUAH))}
        </p>
      </div>

      {/* Sale & Margin */}
      {product.folderIsPersonal ? (
        <div className="hidden md:block w-32 shrink-0">
          <p className="text-[11px] text-(--subtle-fg)">Назначение</p>
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-(--primary)">
            <User className="size-3" />
            Для себя
          </span>
        </div>
      ) : (
        <div className="hidden md:block w-32 shrink-0">
          <p className="text-[11px] text-(--subtle-fg)">Продажа</p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-[13px] font-semibold text-foreground">
              {d.hasSalePrice ? formatUAH(Math.round(d.priceInUA)) : "—"}
            </span>
            {d.hasSalePrice && (
              <span
                className={`font-mono-num text-[11px] ${
                  d.unitMargin >= 0 ? "text-(--success)" : "text-(--warning)"
                }`}
              >
                {formatUAH(Math.round(d.unitMargin), 0, true)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ROI pill */}
      <div className="hidden lg:flex w-24 justify-end shrink-0">
        {product.folderIsPersonal ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-(--primary)/12 text-[11px] text-(--primary)">
            <User className="size-3" />
            Для себя
          </span>
        ) : !d.hasSalePrice ? (
          <span className="px-2 py-0.5 rounded-full bg-(--warning)/12 font-mono-num text-[11px] text-(--warning)">
            Нет цены
          </span>
        ) : (
          <span
            className={`px-2 py-0.5 rounded-full font-mono-num text-[11px] ${
              d.roi >= 0
                ? "bg-(--success)/12 text-(--success)"
                : "bg-(--warning)/12 text-(--warning)"
            }`}
          >
            ROI {d.roi >= 0 ? "+" : ""}
            {Math.round(d.roi)}%
          </span>
        )}
      </div>

      {/* Progress */}
      <div className="hidden xl:block w-28 shrink-0 space-y-1">
        <div className="flex justify-between text-[11px] font-mono-num text-(--muted-fg)">
          <span>
            {d.totalSells} / {d.totalPurchased}
          </span>
          <span>{d.soldPercent}%</span>
        </div>
        <div className="h-1 w-full rounded-full bg-(--surface-3) overflow-hidden">
          <div
            className="h-full bg-(--primary)"
            style={{ width: `${d.soldPercent}%` }}
          />
        </div>
      </div>

      {/* Quick sale + More */}
      <div className="flex items-center gap-1.5 shrink-0 relative" ref={menuRef}>
        <button
          type="button"
          onClick={(e) => {
            stop(e);
            onQuickSale?.(product);
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-(--primary)/14 hover:bg-(--primary)/24 text-(--primary) text-[12px] font-medium cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span className="hidden sm:inline">Продажа</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            stop(e);
            setMenuOpen((v) => !v);
          }}
          className="p-1.5 rounded-[8px] bg-(--surface-2) hover:bg-(--surface-3) text-(--muted-fg) hover:text-foreground cursor-pointer"
        >
          <MoreHorizontal className="size-4" />
        </button>

        {menuOpen && (
          <div
            onClick={stop}
            className="absolute right-0 top-full mt-1 z-40 w-48 rounded-sm border border-(--border-subtle) bg-(--surface) shadow-xl p-1 text-[12px]"
          >
            {onSectionChange && (
              <div>
                <button
                  type="button"
                  onClick={() => setSectionMenuOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-(--surface-2) text-foreground text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Tag className="size-3.5 text-(--muted-fg)" />
                    Секция
                  </span>
                  <span className="text-[10px] text-(--subtle-fg) truncate max-w-18">
                    {sectionMeta ? sectionMeta.label : "Авто"}
                  </span>
                </button>
                {sectionMenuOpen && (
                  <div className="mt-0.5 mb-1 pl-2 border-l border-(--border-subtle) ml-3 space-y-0.5">
                    {PRODUCT_SECTIONS.map((sec) => {
                      const isActive = effectiveSection === sec.key;
                      return (
                        <button
                          key={sec.key}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSectionChange(product, sec.key);
                          }}
                          className={`w-full flex items-center gap-2 px-2 py-1 rounded-[5px] text-left cursor-pointer ${
                            isActive
                              ? "bg-(--surface-3) text-foreground font-medium"
                              : "text-(--muted-fg) hover:bg-(--surface-2) hover:text-foreground"
                          }`}
                        >
                          <SectionIcon
                            section={sec.key}
                            className="size-3 shrink-0"
                            style={{ color: sec.color }}
                          />
                          <span className="flex-1 truncate">{sec.label}</span>
                          {isActive && (
                            <Check className="size-3 text-(--primary)" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {onCopy && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCopy(product);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-(--surface-2) text-foreground text-left cursor-pointer"
              >
                <Copy className="size-3.5 text-(--muted-fg)" />
                Копировать
              </button>
            )}
            {onArchiveToggle && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onArchiveToggle(product);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-(--surface-2) text-foreground text-left cursor-pointer"
              >
                {product.archive ? (
                  <>
                    <PackageOpen className="size-3.5 text-(--muted-fg)" />
                    Вернуть из архива
                  </>
                ) : (
                  <>
                    <Archive className="size-3.5 text-(--muted-fg)" />
                    В архив
                  </>
                )}
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(product);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-destructive/15 text-destructive text-left cursor-pointer"
              >
                <Trash2 className="size-3.5" />
                Удалить
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
