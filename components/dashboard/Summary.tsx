"use client";

import { useState } from "react";
import { Wallet, TrendingUp, Package, Sparkles, X } from "lucide-react";
import type { ProductUI } from "./ProductCard";
import {
  calcDashboardSummary,
  calcOlxNetPrice,
  formatUAH,
  pluralizeRu,
} from "@/lib/product-finance";

type SummaryProps = {
  products: ProductUI[];
  globalRate?: number;
  folderColorMap?: Map<string, string>;
  onOpenPriceModal?: () => void;
};

export function Summary({
  products,
  globalRate,
  folderColorMap,
  onOpenPriceModal,
}: SummaryProps) {
  const [showBreakEven, setShowBreakEven] = useState(false);

  const summary = calcDashboardSummary(products, globalRate, folderColorMap);

  const profitDeficit = summary.totalSpent - summary.totalIncome;

  const getBreakEvenPlan = () => {
    if (profitDeficit <= 0 || products.length === 0) return null;
    let deficit = profitDeficit;
    const plan: { name: string; count: number; total: number }[] = [];

    const available = products
      .filter((p) => {
        if (p.folderIsPersonal) return false;
        const net =
          p.netPrice && p.netPrice > 0
            ? p.netPrice
            : calcOlxNetPrice(p.priceInUA, 30);
        if (net <= 0) return false;
        return (p.totalPurchased || 0) > (p.sellsCount || 0);
      })
      .map((p) => {
        const net =
          p.netPrice && p.netPrice > 0
            ? p.netPrice
            : calcOlxNetPrice(p.priceInUA, 30);
        return {
          name: p.name,
          price: net,
          remaining: (p.totalPurchased || 0) - (p.sellsCount || 0),
        };
      })
      .sort((a, b) => b.price - a.price);

    for (const item of available) {
      if (deficit <= 0) break;
      const needToSell = Math.min(
        item.remaining,
        Math.ceil(deficit / item.price),
      );
      if (needToSell > 0) {
        plan.push({
          name: item.name,
          count: needToSell,
          total: needToSell * item.price,
        });
        deficit -= needToSell * item.price;
      }
    }

    return {
      plan,
      remainingDeficit: deficit > 0 ? deficit : 0,
      finalProfit: deficit <= 0 ? Math.abs(deficit) : 0,
    };
  };

  const breakEvenPlan = showBreakEven ? getBreakEvenPlan() : null;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: Вложено в товар */}
        <div
          onClick={() => {
            if (profitDeficit > 0) setShowBreakEven(true);
          }}
          className={`rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-[21px] py-[19px] flex flex-col justify-between min-h-[180px] transition-colors ${
            profitDeficit > 0
              ? "cursor-pointer hover:border-[var(--primary)]/40"
              : ""
          }`}
        >
          <div className="flex items-center gap-2 text-[var(--muted-fg)]">
            <Wallet className="size-[15px]" />
            <span className="text-[13px] font-medium">Вложено в товар</span>
          </div>

          <p className="font-mono-num text-[28px] lg:text-[32px] font-semibold tracking-tight text-foreground leading-none my-3">
            {formatUAH(Math.round(summary.totalSpent))}
          </p>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[var(--muted-fg)]">Окупаемость</span>
              <span className="font-mono-num font-medium text-foreground">
                {summary.paybackPercent.toFixed(0)}%
              </span>
            </div>
            <div className="h-[6px] w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                style={{
                  width: `${
                    summary.paybackPercent > 0
                      ? Math.max(2, summary.paybackPercent)
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-[12px] text-[var(--subtle-fg)] truncate">
              Возвращено {formatUAH(Math.round(summary.totalIncome))} из{" "}
              {formatUAH(Math.round(summary.totalSpent))}
            </p>
          </div>
        </div>

        {/* KPI 2: Прибыль */}
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-[21px] py-[19px] flex flex-col justify-between min-h-[180px]">
          <div className="flex items-center gap-2 text-[var(--muted-fg)]">
            <TrendingUp className="size-[15px]" />
            <span className="text-[13px] font-medium">Прибыль</span>
          </div>

          <div className="grid grid-cols-2 gap-4 my-2">
            <div className="space-y-1">
              <p className="text-[12px] text-[var(--muted-fg)]">Фактическая</p>
              <p
                className={`font-mono-num text-[24px] lg:text-[28px] font-semibold leading-none ${
                  summary.actualProfit > 0
                    ? "text-[var(--success)]"
                    : "text-foreground"
                }`}
              >
                {formatUAH(Math.round(summary.actualProfit), 0, summary.actualProfit > 0)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[12px] text-[var(--muted-fg)]">
                Прогноз, чистыми
              </p>
              <p
                className={`font-mono-num text-[24px] lg:text-[28px] font-semibold leading-none ${
                  summary.totalProjectedProfit >= 0
                    ? "text-[var(--success)]"
                    : "text-[var(--warning)]"
                }`}
              >
                {formatUAH(Math.round(summary.totalProjectedProfit), 0, true)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono-num text-[11px] font-medium ${
                summary.projectedRoi >= 0
                  ? "bg-[var(--success)]/15 text-[var(--success)]"
                  : "bg-[var(--warning)]/15 text-[var(--warning)]"
              }`}
            >
              ROI{" "}
              {summary.projectedRoi.toLocaleString("ru-RU", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              %
            </span>
            <span className="text-[12px] text-[var(--subtle-fg)]">
              если продать все остатки
            </span>
          </div>
        </div>

        {/* KPI 3: Склад */}
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-[21px] py-[19px] flex flex-col justify-between min-h-[180px]">
          <div className="flex items-center gap-2 text-[var(--muted-fg)]">
            <Package className="size-[15px]" />
            <span className="text-[13px] font-medium">Склад</span>
          </div>

          <div className="grid grid-cols-2 gap-4 my-2">
            <div className="space-y-1">
              <p className="text-[12px] text-[var(--muted-fg)]">Продано</p>
              <p className="font-mono-num text-[24px] lg:text-[28px] font-semibold text-foreground leading-none">
                {summary.totalSoldUnits} шт
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenPriceModal?.()}
              disabled={!onOpenPriceModal}
              className="space-y-1 text-left group cursor-pointer disabled:cursor-default"
            >
              <p className="text-[12px] text-[var(--muted-fg)] group-hover:text-foreground transition-colors">
                Без цены продажи
              </p>
              <p
                className={`font-mono-num text-[24px] lg:text-[28px] font-semibold leading-none ${
                  summary.noPriceCount > 0
                    ? "text-[var(--warning)]"
                    : "text-foreground"
                }`}
              >
                {summary.noPriceCount}{" "}
                {pluralizeRu(summary.noPriceCount, "товар", "товара", "товаров")}
              </p>
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-[2px] h-[6px] w-full rounded-full overflow-hidden bg-[var(--surface-3)]">
              {summary.folderDistribution.map((seg) => (
                <div
                  key={seg.folderId}
                  title={`${seg.folderName}: ${seg.count} шт.`}
                  className="h-full rounded-[3px] transition-all duration-300"
                  style={{
                    width: `${Math.max(1.5, seg.percent)}%`,
                    backgroundColor: seg.color,
                  }}
                />
              ))}
            </div>
            <p className="text-[12px] text-[var(--subtle-fg)]">
              {summary.productCount}{" "}
              {pluralizeRu(summary.productCount, "товар", "товара", "товаров")} в{" "}
              {summary.folderCount}{" "}
              {pluralizeRu(summary.folderCount, "папке", "папках", "папках")}
            </p>
          </div>
        </div>
      </div>

      {/* Break-even Plan Modal (preserved business logic) */}
      {showBreakEven && breakEvenPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => setShowBreakEven(false)}
        >
          <div
            className="w-full max-w-lg rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-[var(--primary)]" />
                <h3 className="text-[15px] font-semibold text-foreground">
                  План выхода в ноль
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakEven(false)}
                className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between rounded-[10px] bg-[var(--surface-2)] border border-[var(--border-subtle)] px-4 py-3 text-[13px]">
                <span className="text-[var(--muted-fg)]">
                  Осталось до окупаемости
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {formatUAH(Math.round(profitDeficit))}
                </span>
              </div>

              {breakEvenPlan.plan.length > 0 ? (
                <div className="space-y-2">
                  {breakEvenPlan.plan.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[13px]"
                    >
                      <span className="truncate pr-3 text-foreground">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-3 shrink-0 font-mono-num">
                        <span className="text-[var(--primary)] font-medium">
                          {item.count} шт
                        </span>
                        <span className="text-[var(--muted-fg)]">
                          +{formatUAH(Math.round(item.total))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-[var(--subtle-fg)] text-center py-4">
                  Нет товаров с указанной ценой и остатком на складе.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
