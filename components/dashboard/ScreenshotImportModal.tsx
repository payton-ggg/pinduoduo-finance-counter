"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Loader2,
  X,
  Clipboard,
  Sparkles,
  KeyRound,
  AlertCircle,
} from "lucide-react";
import { getShippingRatePerKg } from "@/lib/tariffs";
import { calcOlxNetPrice } from "@/lib/product-finance";
import { inferProductSection, normalizeSection } from "@/lib/sections";
import { AiKeysModal } from "@/components/settings/AiKeysModal";

interface ScreenshotImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedFolderId?: string | null;
}

type ShippingChoice = "auto" | "air" | "sea";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function cropProductImage(
  file: File,
  cropBox?: number[],
): Promise<File> {
  const dataUrl = await fileToDataUrl(file);
  const img = await loadImage(dataUrl);
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  let sx = 0;
  let sy = 0;
  let sw = w;
  let sh = h;

  if (
    Array.isArray(cropBox) &&
    cropBox.length === 4 &&
    cropBox.every((n) => typeof n === "number" && !Number.isNaN(n))
  ) {
    const [ymin, xmin, ymax, xmax] = cropBox;
    if (
      ymin >= 0 &&
      xmin >= 0 &&
      ymax <= 1000 &&
      xmax <= 1000 &&
      ymax - ymin >= 120 &&
      xmax - xmin >= 120
    ) {
      sx = Math.max(0, Math.min(w - 1, Math.round((xmin / 1000) * w)));
      sy = Math.max(0, Math.min(h - 1, Math.round((ymin / 1000) * h)));
      sw = Math.max(1, Math.min(w - sx, Math.round(((xmax - xmin) / 1000) * w)));
      sh = Math.max(1, Math.min(h - sy, Math.round(((ymax - ymin) / 1000) * h)));
    }
  } else if (h > w * 1.5) {
    // Fallback crop for standard Pinduoduo mobile screenshot
    sy = Math.min(h - 1, Math.round(h * 0.0625));
    sh = Math.max(1, Math.min(h - sy, Math.round(h * 0.4555)));
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, sw);
  canvas.height = Math.max(1, sh);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) return file;
  const baseName = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}_crop.jpg`, { type: "image/jpeg" });
}

export function ScreenshotImportModal({
  isOpen,
  onClose,
  selectedFolderId,
}: ScreenshotImportModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progressText, setProgressText] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [needsKeyConfig, setNeedsKeyConfig] = useState<boolean>(false);
  const [aiKeysOpen, setAiKeysOpen] = useState<boolean>(false);
  const [shippingChoice, setShippingChoice] = useState<ShippingChoice>("auto");
  const [markup, setMarkup] = useState<string>("1.8");
  const [autoCrop, setAutoCrop] = useState<boolean>(true);
  const [createImmediately, setCreateImmediately] = useState<boolean>(false);
  const [targetFolderId, setTargetFolderId] = useState<string>(
    selectedFolderId || "",
  );
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    setTargetFolderId(selectedFolderId || "");
  }, [selectedFolderId]);

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/folders")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setFolders(data);
          if (!selectedFolderId && data.length > 0) {
            setTargetFolderId((prev) => prev || data[0].id);
          }
        }
      })
      .catch(() => {});
  }, [isOpen, selectedFolderId]);

  const processFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setIsLoading(true);
    setError(null);
    setNeedsKeyConfig(false);

    try {
      const ratesRes = await fetch("/api/rates");
      const ratesData = ratesRes.ok ? await ratesRes.json() : {};
      const rateCNY = Number(ratesData.cny) || 6.8;
      const rateUSD = Number(ratesData.usd) || 45.4;
      const markupNum = Math.max(0.1, parseFloat(markup) || 1.8);

      const shouldBatchCreate = createImmediately || files.length > 1;
      if (shouldBatchCreate && !targetFolderId) {
        throw new Error("Выберите папку для создания товаров");
      }

      let lastSinglePrefill: any = null;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgressText(
          files.length > 1
            ? `AI анализирует ${i + 1} из ${files.length}…`
            : "AI анализирует скриншот…",
        );

        // 1. Parse screenshot with Google Gemini Vision
        const base64Image = await fileToDataUrl(file);
        const parseRes = await fetch("/api/ai/parse-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ base64Image }),
        });
        const parseData = await parseRes.json().catch(() => ({}));
        if (!parseRes.ok) {
          if (
            parseData.code === "NO_API_KEY" ||
            parseRes.status === 401 ||
            parseRes.status === 403 ||
            parseRes.status === 422
          ) {
            setNeedsKeyConfig(true);
          }
          throw new Error(
            parseData.error ||
              `Ошибка AI-распознавания (HTTP ${parseRes.status})`,
          );
        }
        const parsed = parseData.data || {};

        // 2. Crop product photo if enabled
        const fileToUpload = autoCrop
          ? await cropProductImage(file, parsed.cropBox)
          : file;

        setProgressText(
          files.length > 1
            ? `Загружаем фото ${i + 1} из ${files.length}…`
            : "Загружаем обрезанное фото…",
        );

        const formData = new FormData();
        formData.append("file", fileToUpload);
        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok) {
          throw new Error(
            uploadData.error || "Не удалось загрузить изображение",
          );
        }
        const imageUrl = uploadData.secure_url || uploadData.url;

        // 3. Compute weight, shipping, and selling price
        const priceCNY = Number(parsed.priceCNY) || 0;
        const weight = Number(parsed.weight) || 0;
        const resolvedShippingType: "air" | "sea" =
          shippingChoice === "auto"
            ? parsed.shippingType === "sea" || weight >= 600
              ? "sea"
              : "air"
            : shippingChoice;

        const ratePerKg = getShippingRatePerKg(resolvedShippingType);
        const shippingUA =
          weight > 0
            ? parseFloat(((weight / 1000) * ratePerKg * rateUSD).toFixed(2))
            : 0;
        const costUA = priceCNY * rateCNY;
        const priceInUA =
          costUA + shippingUA > 0
            ? Math.round((costUA + shippingUA) * markupNum)
            : 0;
        const netPrice =
          priceInUA > 0
            ? parseFloat(calcOlxNetPrice(priceInUA).toFixed(2))
            : 0;

        const enriched = {
          ...parsed,
          priceCNY,
          weight: weight || undefined,
          shippingType: resolvedShippingType,
          purchasedCount: 1,
          shippingUA: shippingUA || undefined,
          priceInUA: priceInUA || undefined,
          netPrice: netPrice || undefined,
          rateCNY,
          rateUSD,
        };

        if (shouldBatchCreate) {
          setProgressText(
            files.length > 1
              ? `Создаём товар ${i + 1} из ${files.length}…`
              : "Создаём товар…",
          );
          const createRes = await fetch("/api/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: enriched.name || "Новый товар",
              section:
                normalizeSection(enriched.section) ??
                inferProductSection(enriched.name, enriched.pddSearchQuery),
              images: imageUrl ? [imageUrl] : [],
              folderId: targetFolderId,
              variants: [
                {
                  priceCNY: enriched.priceCNY,
                  priceInUA: enriched.priceInUA ?? null,
                  netPrice: enriched.netPrice ?? null,
                  weight: enriched.weight ?? null,
                  purchasedCount: 1,
                  sellsCount: null,
                  shippingUA: enriched.shippingUA ?? null,
                  rateCNY,
                  rateUSD,
                  shippingType: resolvedShippingType,
                  pddSearchQuery: enriched.pddSearchQuery || null,
                  isIncluded: true,
                },
              ],
            }),
          });
          if (!createRes.ok) {
            const errBody = await createRes.json().catch(() => ({}));
            throw new Error(errBody.error || "Ошибка при создании товара");
          }
        } else {
          lastSinglePrefill = { imageUrl, parsed: enriched };
        }
      }

      if (shouldBatchCreate) {
        onClose();
        window.location.reload();
        return;
      }

      if (lastSinglePrefill && typeof window !== "undefined") {
        sessionStorage.setItem(
          "pdd_screenshot_prefill",
          JSON.stringify(lastSinglePrefill),
        );
      }

      onClose();
      const params = new URLSearchParams();
      if (targetFolderId) params.set("folderId", targetFolderId);
      params.set("fromScreenshot", "1");
      router.push(`/product?${params.toString()}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ошибка при распознавании скриншота",
      );
    } finally {
      setIsLoading(false);
      setProgressText("");
    }
  };

  const processFilesRef = useRef(processFiles);
  processFilesRef.current = processFiles;

  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }
      if (pastedFiles.length > 0) {
        processFilesRef.current(pastedFiles);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => !isLoading && onClose()}
    >
      <div
        className="w-full max-w-md rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[var(--primary)]" />
            <h2 className="text-[15px] font-semibold text-foreground">
              AI-импорт со скриншота
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAiKeysOpen(true)}
              disabled={isLoading}
              title="Настроить API-ключи"
              className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
            >
              <KeyRound className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => !isLoading && onClose()}
              className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* AI Settings */}
          <div className="grid grid-cols-2 gap-3 text-[12px]">
            <div>
              <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                Доставка
              </label>
              <select
                value={shippingChoice}
                onChange={(e) =>
                  setShippingChoice(e.target.value as ShippingChoice)
                }
                disabled={isLoading}
                className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1.5 text-foreground outline-none"
              >
                <option value="auto">Авто (AI по весу)</option>
                <option value="sea">Море ($7.3/кг)</option>
                <option value="air">Авиа ($18.5/кг)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                Наценка (× от себест.)
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={markup}
                onChange={(e) => setMarkup(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1.5 text-foreground outline-none"
              />
            </div>
          </div>

          {folders.length > 0 && (
            <div className="text-[12px]">
              <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                Папка
              </label>
              <select
                value={targetFolderId}
                onChange={(e) => setTargetFolderId(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1.5 text-foreground outline-none"
              >
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--muted-fg)]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCrop}
                onChange={(e) => setAutoCrop(e.target.checked)}
                disabled={isLoading}
                className="rounded"
              />
              Автообрезка фото
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={createImmediately}
                onChange={(e) => setCreateImmediately(e.target.checked)}
                disabled={isLoading}
                className="rounded"
              />
              Создать сразу без формы
            </label>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = Array.from(e.dataTransfer.files || []).filter(
                (f) => f.type.startsWith("image/"),
              );
              if (dropped.length > 0) processFiles(dropped);
            }}
            onClick={() => !isLoading && fileInputRef.current?.click()}
            className="border border-dashed border-[var(--border-subtle)] hover:border-[var(--primary)]/60 rounded-[12px] bg-[var(--surface-2)] p-7 text-center transition-colors cursor-pointer space-y-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const selected = Array.from(e.target.files || []);
                e.target.value = "";
                if (selected.length > 0) processFiles(selected);
              }}
            />

            {isLoading ? (
              <div className="flex flex-col items-center gap-2.5">
                <Loader2 className="size-7 animate-spin text-[var(--primary)]" />
                <p className="text-[13px] font-medium text-foreground">
                  {progressText || "AI обрабатывает…"}
                </p>
              </div>
            ) : (
              <>
                <div className="mx-auto size-11 rounded-[10px] bg-[var(--surface-3)] flex items-center justify-center text-[var(--primary)]">
                  <Upload className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-[13px] font-medium text-foreground">
                    Нажмите, перетащите (можно пачкой) или Ctrl+V
                  </p>
                  <p className="text-[12px] text-[var(--subtle-fg)]">
                    Google Gemini обрежет фото, определит вес (+100г), цену и
                    рассчитает продажу
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--muted-fg)]">
                  <Clipboard className="size-3" />
                  1 скриншот → форма · 2+ скриншотов → автосоздание
                </div>
              </>
            )}
          </div>

          {error && (
            <div className="space-y-2 text-[12px] text-destructive bg-destructive/10 border border-destructive/25 rounded-[8px] px-3 py-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {needsKeyConfig && (
                <button
                  type="button"
                  onClick={() => setAiKeysOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-foreground hover:border-[var(--primary)]/50 cursor-pointer"
                >
                  <KeyRound className="size-3 text-[var(--primary)]" />
                  Настроить API-ключи
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <AiKeysModal isOpen={aiKeysOpen} onClose={() => setAiKeysOpen(false)} />
    </div>
  );
}
