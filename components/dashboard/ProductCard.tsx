"use client";

import { memo, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Check,
  Layers,
  MoreHorizontal,
  Plus,
  Image as ImageIcon,
  Copy,
  Archive,
  Trash2,
  ExternalLink,
  PackageOpen,
  User,
  Tag,
} from "lucide-react";
import { getProductMetrics, type SortKey } from "@/lib/sorting";
import {
  calcOlxNetPrice,
  formatUAH,
  getFolderColor,
  pluralizeRu,
} from "@/lib/product-finance";
import {
  PRODUCT_SECTIONS,
  getEffectiveSection,
  getSectionMeta,
  type ProductSectionKey,
} from "@/lib/sections";
import { SectionIcon } from "./SectionIcon";
import { getShippingRatePerKg } from "@/lib/tariffs";

export type ProductVariantUI = {
  id?: string;
  priceCNY: number;
  priceInUA?: number | null;
  netPrice?: number | null;
  rateCNY?: number | null;
  rateUSD?: number | null;
  purchasedCount?: number | null;
  sellsCount?: number | null;
  shippingUA?: number | null;
  managementUAH?: number | null;
  weight?: number | null;
  shippingType?: string | null;
  customShippingRate?: number | null;
  commissionFlat?: number | null;
  pddSearchQuery?: string | null;
  isIncluded?: boolean;
};

export type ProductUI = {
  id: string | number;
  name: string;
  img: string;
  spent: number;
  income: number;
  priceCNY: number;
  shippingUA?: number;
  managementUAH?: number;
  priceInUA?: number;
  netPrice?: number;
  totalPurchased?: number;
  sellsCount?: number;
  archive?: number | null;
  rateCNY?: number;
  rateUSD?: number;
  section?: string | null;
  folderId?: string | null;
  folderName?: string | null;
  folderIsPersonal?: boolean;
  weight?: number | null;
  variantCount: number;
  variantsList?: ProductVariantUI[];
};

type ProductCardProps = {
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
  activeSortKey?: SortKey;
  folderColor?: string;
};

export function computeCardDisplay(product: ProductUI, globalRate?: number) {
  const variants =
    product.variantsList && product.variantsList.length > 0
      ? product.variantsList
      : [
          {
            priceCNY: product.priceCNY,
            priceInUA: product.priceInUA,
            netPrice: product.netPrice,
            rateCNY: product.rateCNY,
            rateUSD: product.rateUSD,
            purchasedCount: product.totalPurchased,
            sellsCount: product.sellsCount,
            shippingUA: product.shippingUA,
            managementUAH: product.managementUAH,
            weight: product.weight,
          } as ProductVariantUI,
        ];

  const first = variants[0];
  const actualRateCNY = first.rateCNY || product.rateCNY || globalRate || 0;
  const basePurchaseUAH =
    actualRateCNY > 0 ? first.priceCNY * actualRateCNY : first.priceCNY;

  const purchased =
    Number(first.purchasedCount ?? product.totalPurchased) || 0;
  const shippingUA = Number(first.shippingUA ?? product.shippingUA) || 0;
  const managementUAH =
    Number(first.managementUAH ?? product.managementUAH) || 0;
  const weight = Number(first.weight ?? product.weight) || 0;
  const rateUSD = first.rateUSD || product.rateUSD || 0;

  let unitShippingUAH = 0;
  if (purchased > 0 && shippingUA > 0) {
    unitShippingUAH = shippingUA / purchased;
  } else if (weight > 0 && rateUSD > 0) {
    const ratePerKgUSD = getShippingRatePerKg(
      first.shippingType,
      first.customShippingRate,
    );
    unitShippingUAH = (weight / 1000) * ratePerKgUSD * rateUSD;
  }
  const unitManagementUAH = purchased > 0 ? managementUAH / purchased : 0;
  const unitCostUAH = basePurchaseUAH + unitShippingUAH + unitManagementUAH;

  const priceInUA = Number(first.priceInUA ?? product.priceInUA) || 0;
  const actualNetPrice =
    first.netPrice && first.netPrice > 0
      ? first.netPrice
      : calcOlxNetPrice(priceInUA, first.commissionFlat);

  const hasSalePrice = priceInUA > 0 || actualNetPrice > 0;
  const unitMargin = hasSalePrice ? actualNetPrice - unitCostUAH : 0;

  const metrics = getProductMetrics(product, globalRate);
  const totalPurchased = product.totalPurchased || 0;
  const totalSells = product.sellsCount || 0;
  const soldPercent =
    totalPurchased > 0
      ? Math.min(100, Math.round((totalSells / totalPurchased) * 100))
      : 0;

  const isPlaceholder =
    !product.img ||
    product.img.includes("placehold.co") ||
    product.img === "/placeholder.png";

  return {
    first,
    unitCostUAH,
    priceInUA,
    actualNetPrice,
    hasSalePrice,
    unitMargin,
    roi: metrics.roi,
    totalPurchased,
    totalSells,
    soldPercent,
    isPlaceholder,
  };
}

export const ProductCard = memo(function ProductCard({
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
}: ProductCardProps) {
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
      className={`group rounded-[14px] border bg-[var(--surface)] overflow-hidden flex flex-col h-full transition-colors ${
        isSelected
          ? "border-[var(--primary)] ring-1 ring-[var(--primary)]/40"
          : "border-[var(--border-subtle)] hover:border-[var(--primary)]/40"
      }`}
    >
      {/* Photo Header */}
      <div
        className="relative h-[200px] w-full overflow-hidden shrink-0"
        style={{
          backgroundImage:
            "linear-gradient(142deg, var(--surface-3) 0%, var(--surface) 85%)",
        }}
      >
        {!showPlaceholder ? (
          <Image
            src={product.img}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
            className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[var(--subtle-fg)]">
            <ImageIcon className="size-8 opacity-60" />
          </div>
        )}

        {/* Top-left selection checkbox */}
        {onToggle && (
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              onToggle();
            }}
            aria-label="Выбрать товар"
            className={`absolute top-3 left-3 z-20 size-[22px] rounded-[7px] flex items-center justify-center backdrop-blur-[7px] border transition-all cursor-pointer ${
              isSelected
                ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]"
                : "bg-[#0b0c0f]/55 border-white/15 text-transparent hover:border-white/35"
            }`}
          >
            <Check className="size-3.5 stroke-[2.5]" />
          </button>
        )}

        {/* Top-right ROI / No price pill */}
        <div className="absolute top-3 right-2.5 z-10 backdrop-blur-[7px] bg-[#0b0c0f]/55 border border-white/15 rounded-full px-2.5 py-1">
          {product.folderIsPersonal ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--primary)] whitespace-nowrap">
              <User className="size-3" />
              Для себя
            </span>
          ) : !d.hasSalePrice ? (
            <span className="font-mono-num text-[11px] font-medium text-[var(--warning)] whitespace-nowrap">
              Нет цены
            </span>
          ) : (
            <span
              className={`font-mono-num text-[11px] font-medium whitespace-nowrap ${
                d.roi >= 0 ? "text-[var(--success)]" : "text-[var(--warning)]"
              }`}
            >
              ROI {d.roi >= 0 ? "+" : ""}
              {d.roi > 9999 ? "∞" : Math.round(d.roi)}%
            </span>
          )}
        </div>

        {/* Bottom-left version count pill */}
        <div className="absolute bottom-3 left-3 z-10 backdrop-blur-[7px] bg-[#0b0c0f]/55 border border-white/15 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1.5">
          <Layers className="size-[11px] text-white/90" />
          <span className="text-[11px] font-medium text-white whitespace-nowrap">
            {product.variantCount}{" "}
            {pluralizeRu(product.variantCount, "версия", "версии", "версий")}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 pt-3.5 flex-1 flex flex-col gap-3.5">
        {/* Title + Folder */}
        <div className="space-y-1">
          <h3 className="text-[14px] font-semibold text-foreground truncate group-hover:text-[var(--primary)] transition-colors">
            {product.name}
          </h3>
          <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--muted-fg)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="size-1.5 rounded-full shrink-0"
                style={{ backgroundColor: dotColor }}
              />
              <span className="truncate">{product.folderName || "Без папки"}</span>
            </div>
            {sectionMeta && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[10px] font-medium text-[var(--muted-fg)] shrink-0"
                title={`Секция: ${sectionMeta.label}`}
              >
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

        {/* Cost & Sale price */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] text-[var(--subtle-fg)]">Себестоимость</p>
            <p className="font-mono-num text-[15px] font-semibold text-foreground truncate">
              {formatUAH(Math.round(d.unitCostUAH))}
            </p>
            <p className="font-mono-num text-[11px] font-medium text-[var(--subtle-fg)] truncate">
              {d.first.priceCNY.toLocaleString("ru-RU")} ¥
            </p>
          </div>

          {product.folderIsPersonal ? (
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] text-[var(--subtle-fg)]">Назначение</p>
              <p className="text-[13px] font-medium text-[var(--primary)] flex items-center gap-1 truncate">
                <User className="size-3.5 shrink-0" />
                Для себя
              </p>
              <p className="text-[11px] text-[var(--subtle-fg)] truncate">
                Без продажи
              </p>
            </div>
          ) : (
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] text-[var(--subtle-fg)]">Продажа</p>
              <p className="font-mono-num text-[15px] font-semibold text-foreground truncate">
                {d.hasSalePrice ? formatUAH(Math.round(d.priceInUA)) : "—"}
              </p>
              {d.hasSalePrice ? (
                <p
                  className={`font-mono-num text-[11px] font-medium truncate ${
                    d.unitMargin >= 0
                      ? "text-[var(--success)]"
                      : "text-[var(--warning)]"
                  }`}
                >
                  {formatUAH(Math.round(d.unitMargin), 0, true)} / шт
                </p>
              ) : (
                <p className="text-[11px] font-medium text-[var(--warning)] truncate">
                  Цена не указана
                </p>
              )}
            </div>
          )}
        </div>

        {/* Sales Progress */}
        <div className="space-y-1.5 mt-auto">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[var(--muted-fg)]">
              Продано {d.totalSells} из {d.totalPurchased}
            </span>
            <span className="font-mono-num font-medium text-[var(--subtle-fg)]">
              {d.soldPercent}%
            </span>
          </div>
          <div className="h-[4px] w-full rounded-[2px] bg-[var(--surface-3)] overflow-hidden">
            <div
              className="h-full rounded-[2px] bg-[var(--primary)] transition-all duration-300"
              style={{ width: `${d.soldPercent}%` }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 relative" ref={menuRef}>
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              onQuickSale?.(product);
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-[8px] bg-[var(--primary)]/14 hover:bg-[var(--primary)]/24 text-[var(--primary)] text-[13px] font-medium transition-colors cursor-pointer"
          >
            <Plus className="size-3.5" />
            Продажа
          </button>

          <button
            type="button"
            onClick={(e) => {
              stop(e);
              setMenuOpen((v) => !v);
            }}
            className="p-2 rounded-[8px] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--muted-fg)] hover:text-foreground transition-colors cursor-pointer shrink-0"
            title="Действия"
          >
            <MoreHorizontal className="size-4" />
          </button>

          {menuOpen && (
            <div
              onClick={stop}
              className="absolute right-0 bottom-full mb-1.5 z-40 w-48 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[12px]"
            >
              <a
                href={`/product/${product.id}`}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground"
              >
                <ExternalLink className="size-3.5 text-[var(--muted-fg)]" />
                Открыть товар
              </a>
              {onSectionChange && (
                <div>
                  <button
                    type="button"
                    onClick={() => setSectionMenuOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Tag className="size-3.5 text-[var(--muted-fg)]" />
                      Секция
                    </span>
                    <span className="text-[10px] text-[var(--subtle-fg)] truncate max-w-[72px]">
                      {sectionMeta ? sectionMeta.label : "Авто"}
                    </span>
                  </button>
                  {sectionMenuOpen && (
                    <div className="mt-0.5 mb-1 pl-2 border-l border-[var(--border-subtle)] ml-3 space-y-0.5">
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
                                ? "bg-[var(--surface-3)] text-foreground font-medium"
                                : "text-[var(--muted-fg)] hover:bg-[var(--surface-2)] hover:text-foreground"
                            }`}
                          >
                            <SectionIcon
                              section={sec.key}
                              className="size-3 shrink-0"
                              style={{ color: sec.color }}
                            />
                            <span className="flex-1 truncate">{sec.label}</span>
                            {isActive && (
                              <Check className="size-3 text-[var(--primary)]" />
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
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                >
                  <Copy className="size-3.5 text-[var(--muted-fg)]" />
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
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                >
                  {product.archive ? (
                    <>
                      <PackageOpen className="size-3.5 text-[var(--muted-fg)]" />
                      Вернуть из архива
                    </>
                  ) : (
                    <>
                      <Archive className="size-3.5 text-[var(--muted-fg)]" />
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
    </div>
  );
});
