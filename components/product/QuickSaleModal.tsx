"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, X, Layers } from "lucide-react";
import { calcOlxNetPrice, formatUAH } from "@/lib/product-finance";

export type QuickSaleVariant = {
  id?: string;
  priceCNY: number;
  priceInUA?: number | null;
  netPrice?: number | null;
  commissionFlat?: number | null;
  purchasedCount?: number | null;
  sellsCount?: number | null;
  pddSearchQuery?: string | null;
  isIncluded?: boolean | null;
};

interface QuickSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string | number;
  productName: string;
  variants: QuickSaleVariant[];
  initialVariantId?: string;
  onSuccess: (payload: {
    productId: string | number;
    variantId?: string;
    quantity: number;
    amount: number;
    income?: { id: string; amount: number; createdAt: string };
  }) => void;
}

export function QuickSaleModal({
  isOpen,
  onClose,
  productId,
  productName,
  variants,
  initialVariantId,
  onSuccess,
}: QuickSaleModalProps) {
  const includedVariants = variants.filter((v) => v.isIncluded !== false);
  const selectableVariants =
    includedVariants.length > 0 ? includedVariants : variants;

  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [unitAmount, setUnitAmount] = useState<string>("");
  const [withoutCommission, setWithoutCommission] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVariant =
    selectableVariants.find((v) => v.id === selectedVariantId) ||
    selectableVariants[0];

  useEffect(() => {
    if (!isOpen) return;
    const def =
      (initialVariantId &&
        selectableVariants.find((v) => v.id === initialVariantId)) ||
      selectableVariants[0];
    setSelectedVariantId(def?.id || "");
    setQuantity(1);
    setWithoutCommission(false);
    setError(null);

    if (def) {
      const net =
        def.netPrice && def.netPrice > 0
          ? def.netPrice
          : calcOlxNetPrice(def.priceInUA, def.commissionFlat);
      setUnitAmount(net > 0 ? String(Math.round(net * 100) / 100) : "");
    } else {
      setUnitAmount("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialVariantId]);

  const handleVariantChange = (vId: string) => {
    setSelectedVariantId(vId);
    const v = selectableVariants.find((item) => item.id === vId);
    if (v) {
      const val = withoutCommission
        ? Number(v.priceInUA) || 0
        : v.netPrice && v.netPrice > 0
          ? v.netPrice
          : calcOlxNetPrice(v.priceInUA, v.commissionFlat);
      setUnitAmount(val > 0 ? String(Math.round(val * 100) / 100) : "");
    }
  };

  const toggleCommission = () => {
    const next = !withoutCommission;
    setWithoutCommission(next);
    if (selectedVariant) {
      const val = next
        ? Number(selectedVariant.priceInUA) || 0
        : selectedVariant.netPrice && selectedVariant.netPrice > 0
          ? selectedVariant.netPrice
          : calcOlxNetPrice(
              selectedVariant.priceInUA,
              selectedVariant.commissionFlat,
            );
      if (val > 0) {
        setUnitAmount(String(Math.round(val * 100) / 100));
      }
    }
  };

  if (!isOpen) return null;

  const parsedUnit = Number(unitAmount) || 0;
  const totalAmount = Math.round(parsedUnit * quantity * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedUnit) || parsedUnit < 0) {
      setError("Введите корректную сумму");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/products/${productId}/sale`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: selectedVariant?.id,
          amount: totalAmount,
          quantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Не удалось отметить продажу");
      }
      onSuccess({
        productId,
        variantId: selectedVariant?.id,
        quantity,
        amount: totalAmount,
        income: data.income,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-foreground">
              Отметить продажу
            </h2>
            <p className="text-[12px] text-[var(--muted-fg)] truncate">
              {productName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {selectableVariants.length > 1 && (
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--muted-fg)] flex items-center gap-1.5">
                <Layers className="size-3.5" />
                Версия товара
              </label>
              <select
                value={selectedVariantId}
                onChange={(e) => handleVariantChange(e.target.value)}
                className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground focus:outline-none focus:border-[var(--primary)]"
              >
                {selectableVariants.map((v, idx) => (
                  <option key={v.id || idx} value={v.id || ""}>
                    Версия {idx + 1}
                    {v.pddSearchQuery ? ` · ${v.pddSearchQuery}` : ""} (
                    {v.sellsCount || 0}/{v.purchasedCount || 0} продано)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                  Сумма за 1 шт (₴)
                </label>
                {selectedVariant?.priceInUA ? (
                  <button
                    type="button"
                    onClick={toggleCommission}
                    className={`text-[11px] font-medium cursor-pointer transition-colors ${
                      withoutCommission
                        ? "text-[var(--success)]"
                        : "text-[var(--primary)] hover:underline"
                    }`}
                  >
                    {withoutCommission ? "С комиссией OLX" : "Без комиссии OLX"}
                  </button>
                ) : null}
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={unitAmount}
                onChange={(e) => setUnitAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 font-mono-num text-[14px] text-foreground focus:outline-none focus:border-[var(--primary)]"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                Кол-во
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))
                }
                className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 font-mono-num text-[14px] text-foreground focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-[10px] bg-[var(--surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-[13px]">
            <span className="text-[var(--muted-fg)]">Итого к зачислению</span>
            <span className="font-mono-num font-semibold text-[var(--success)]">
              {formatUAH(totalAmount, totalAmount % 1 === 0 ? 0 : 2)}
            </span>
          </div>

          {error && (
            <p className="text-[12px] text-destructive bg-destructive/10 border border-destructive/20 rounded-[8px] px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[13px] font-medium text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[9px] bg-[var(--primary)] text-[var(--primary-foreground)] text-[13px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Подтвердить продажу
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
