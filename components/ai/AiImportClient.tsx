"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Upload,
  X,
  Loader2,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Clipboard,
  ArrowRight,
  Plus,
  Clock,
  ExternalLink,
} from "lucide-react";
import { getShippingRatePerKg } from "@/lib/tariffs";
import { calcOlxNetPrice } from "@/lib/product-finance";
import {
  PRODUCT_SECTIONS,
  inferProductSection,
  normalizeSection,
  type ProductSectionKey,
} from "@/lib/sections";
import { AiKeysModal } from "@/components/settings/AiKeysModal";

interface QueuedScreenshot {
  id: string;
  file: File;
  previewUrl: string;
  note: string;
}

interface ReviewedVariant {
  imageIndex: number;
  label: string;
  priceCNY: number;
  weight: number;
  shippingType: "air" | "sea";
  shippingUA: number;
  priceInUA: number;
  netPrice: number;
}

interface ReviewedProduct {
  id: string;
  name: string;
  section: ProductSectionKey | "";
  pddSearchQuery: string;
  sellsCount: number;
  imageUrls: string[];
  variants: ReviewedVariant[];
}

interface AiImportClientProps {
  initialFolders: { id: string; name: string }[];
  initialFolderId: string | null;
  rates: { cny: number; usd: number };
}

interface BgJob {
  id: string;
  status: "pending" | "processing" | "done" | "error";
  folderId: string;
  folderName: string;
  totalImages: number;
  createdCount: number;
  provider?: string | null;
  errorMessage?: string | null;
  createdAt: string;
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

export function AiImportClient({
  initialFolders,
  initialFolderId,
  rates,
}: AiImportClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [queue, setQueue] = useState<QueuedScreenshot[]>([]);
  const [targetFolderId, setTargetFolderId] = useState<string>(
    initialFolderId || initialFolders[0]?.id || "",
  );

  useEffect(() => {
    if (!targetFolderId && initialFolders.length > 0) {
      setTargetFolderId(initialFolderId || initialFolders[0].id);
    }
  }, [initialFolders, initialFolderId, targetFolderId]);
  const [shippingChoice, setShippingChoice] = useState<ShippingChoice>("auto");
  const [weightBuffer, setWeightBuffer] = useState<string>("100");
  const [markup, setMarkup] = useState<string>("1.8");
  const [autoCrop, setAutoCrop] = useState<boolean>(true);
  const [instructions, setInstructions] = useState<string>("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isStartingBg, setIsStartingBg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusText, setStatusText] = useState<string>("");
  const [bgSuccessMsg, setBgSuccessMsg] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsKeyConfig, setNeedsKeyConfig] = useState(false);
  const [aiKeysOpen, setAiKeysOpen] = useState(false);
  const [jobs, setJobs] = useState<BgJob[]>([]);

  const [reviewedProducts, setReviewedProducts] = useState<ReviewedProduct[]>(
    [],
  );

  const loadJobs = async () => {
    try {
      const res = await fetch("/api/ai/jobs");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.jobs)) {
        setJobs(data.jobs);
      }
    } catch {}
  };

  useEffect(() => {
    loadJobs();
  }, []);

  useEffect(() => {
    const hasActive = jobs.some(
      (j) => j.status === "pending" || j.status === "processing",
    );
    if (!hasActive) return;
    const timer = setInterval(loadJobs, 3000);
    return () => clearInterval(timer);
  }, [jobs]);

  const rateCNY = rates.cny || 6.8;
  const rateUSD = rates.usd || 45.4;
  const markupNum = Math.max(0.1, parseFloat(markup) || 1.8);

  const computePrices = (
    priceCNY: number,
    weight: number,
    shippingType: "air" | "sea",
  ) => {
    const ratePerKg = getShippingRatePerKg(shippingType);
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
      priceInUA > 0 ? parseFloat(calcOlxNetPrice(priceInUA).toFixed(2)) : 0;
    return { shippingUA, priceInUA, netPrice };
  };

  const addFilesToQueue = (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    setQueue((prev) => [
      ...prev,
      ...imageFiles.map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        note: "",
      })),
    ]);
    setError(null);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      const pasted: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) pasted.push(f);
        }
      }
      if (pasted.length > 0) addFilesToQueue(pasted);
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const removeFromQueue = (id: string) => {
    setQueue((prev) => {
      const item = prev.find((q) => q.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  const handleStartBackgroundJob = async () => {
    if (queue.length === 0) {
      setError("Сначала добавьте хотя бы один скриншот.");
      return;
    }
    if (!targetFolderId) {
      setError("Выберите папку для сохранения товаров.");
      return;
    }

    setIsStartingBg(true);
    setError(null);
    setBgSuccessMsg(null);
    setNeedsKeyConfig(false);

    try {
      setStatusText(`Загружаем ${queue.length} фото для фона…`);
      const uploadedImages = await Promise.all(
        queue.map(async (item, idx) => {
          const formData = new FormData();
          formData.append("file", item.file);
          const upRes = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });
          const upData = await upRes.json().catch(() => ({}));
          if (!upRes.ok) {
            throw new Error(upData.error || `Ошибка загрузки фото #${idx + 1}`);
          }
          return {
            index: idx + 1,
            url: upData.secure_url || upData.url,
            note: item.note,
          };
        }),
      );

      setStatusText("Запускаем фоновую обработку…");
      const res = await fetch("/api/ai/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderId: targetFolderId,
          instructions,
          shippingChoice,
          weightBufferGrams: parseInt(weightBuffer, 10) || 100,
          markup: markupNum,
          autoCrop,
          images: uploadedImages,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (
          data.code === "NO_API_KEY" ||
          res.status === 401 ||
          res.status === 403 ||
          res.status === 422
        ) {
          setNeedsKeyConfig(true);
        }
        throw new Error(data.error || `Ошибка запуска задачи (HTTP ${res.status})`);
      }

      if (data.job) {
        setJobs((prev) => [data.job, ...prev]);
      } else {
        loadJobs();
      }

      queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
      setQueue([]);
      setInstructions("");
      setBgSuccessMsg(
        "Задача запущена в фоне! Можно закрывать или уходить со страницы — товары появятся в папке автоматически.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось запустить фоновую задачу",
      );
    } finally {
      setIsStartingBg(false);
      setStatusText("");
    }
  };

  const handleAnalyze = async () => {
    if (queue.length === 0) {
      setError("Сначала добавьте хотя бы один скриншот.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setNeedsKeyConfig(false);
    setProviderUsed(null);

    try {
      setStatusText(`Отправляем ${queue.length} фото в AI…`);
      const encodedImages = await Promise.all(
        queue.map(async (item, idx) => ({
          index: idx + 1,
          base64Image: await fileToDataUrl(item.file),
          note: item.note,
        })),
      );

      const res = await fetch("/api/ai/analyze-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: encodedImages,
          instructions,
          shippingChoice,
          weightBufferGrams: (() => {
            const parsedBuf = parseInt(weightBuffer, 10);
            return Number.isNaN(parsedBuf) ? 100 : Math.max(0, parsedBuf);
          })(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (
          data.code === "NO_API_KEY" ||
          res.status === 401 ||
          res.status === 403 ||
          res.status === 422
        ) {
          setNeedsKeyConfig(true);
        }
        throw new Error(
          data.error || `Ошибка AI-анализа (HTTP ${res.status})`,
        );
      }

      setProviderUsed(data.provider || null);
      const aiProducts: any[] = Array.isArray(data.products)
        ? data.products
        : [];

      if (aiProducts.length === 0) {
        throw new Error("AI не вернул ни одного товара. Попробуйте уточнить указания.");
      }

      // Crop and upload each referenced image once
      const uploadedByIndex = new Map<number, string>();
      const cropBoxByIndex = new Map<number, number[]>();

      for (const prod of aiProducts) {
        for (const v of prod.variants || []) {
          if (v.imageIndex && Array.isArray(v.cropBox)) {
            cropBoxByIndex.set(Number(v.imageIndex), v.cropBox);
          }
        }
      }

      for (let i = 0; i < queue.length; i++) {
        const idx1 = i + 1;
        setStatusText(`Обрезаем и загружаем фото ${idx1} из ${queue.length}…`);
        const fileToUpload = autoCrop
          ? await cropProductImage(queue[i].file, cropBoxByIndex.get(idx1))
          : queue[i].file;

        const formData = new FormData();
        formData.append("file", fileToUpload);
        const upRes = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const upData = await upRes.json().catch(() => ({}));
        if (!upRes.ok) {
          throw new Error(upData.error || `Ошибка загрузки фото #${idx1}`);
        }
        const url = upData.secure_url || upData.url;
        if (url) uploadedByIndex.set(idx1, url);
      }

      const mapped: ReviewedProduct[] = aiProducts.map((prod, pIdx) => {
        const indices: number[] = Array.isArray(prod.imageIndices)
          ? prod.imageIndices.map(Number)
          : [pIdx + 1];
        const imageUrls = indices
          .map((idx1) => uploadedByIndex.get(idx1))
          .filter(Boolean) as string[];

        const rawVariants: any[] =
          Array.isArray(prod.variants) && prod.variants.length > 0
            ? prod.variants
            : [
                {
                  imageIndex: indices[0] || 1,
                  label: "Основной",
                  priceCNY: 0,
                  weight: 700,
                  shippingType: shippingChoice === "air" ? "air" : "sea",
                },
              ];

        const variants: ReviewedVariant[] = rawVariants.map((v) => {
          const priceCNY = Number(v.priceCNY) || 0;
          const weight = Number(v.weight) || 0;
          const sType: "air" | "sea" =
            shippingChoice === "air" || shippingChoice === "sea"
              ? shippingChoice
              : v.shippingType === "air"
                ? "air"
                : "sea";
          const calc = computePrices(priceCNY, weight, sType);
          return {
            imageIndex: Number(v.imageIndex) || indices[0] || 1,
            label: String(v.label || "Основной"),
            priceCNY,
            weight,
            shippingType: sType,
            ...calc,
          };
        });

        const prodName = String(prod.name || `Товар #${pIdx + 1}`);
        const resolvedSection =
          normalizeSection(prod.section) ??
          inferProductSection(prodName, prod.pddSearchQuery) ??
          "";

        return {
          id: `rev-${Date.now()}-${pIdx}`,
          name: prodName,
          section: resolvedSection,
          pddSearchQuery: String(prod.pddSearchQuery || ""),
          sellsCount: Number(prod.sellsCount) || 0,
          imageUrls,
          variants,
        };
      });

      setReviewedProducts(mapped);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ошибка при обработке скриншотов",
      );
    } finally {
      setIsAnalyzing(false);
      setStatusText("");
    }
  };

  const updateVariantField = (
    prodId: string,
    vIdx: number,
    field: "priceCNY" | "weight" | "shippingType" | "priceInUA",
    value: any,
  ) => {
    setReviewedProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const nextVariants = p.variants.map((v, idx) => {
          if (idx !== vIdx) return v;
          const updated = { ...v, [field]: value };
          if (field === "priceInUA") {
            const pua = Number(value) || 0;
            updated.priceInUA = pua;
            updated.netPrice =
              pua > 0 ? parseFloat(calcOlxNetPrice(pua).toFixed(2)) : 0;
            return updated;
          }
          const calc = computePrices(
            Number(updated.priceCNY) || 0,
            Number(updated.weight) || 0,
            updated.shippingType,
          );
          return { ...updated, ...calc };
        });
        return { ...p, variants: nextVariants };
      }),
    );
  };

  const handleSaveAll = async () => {
    if (!targetFolderId) {
      setError("Выберите папку для сохранения товаров.");
      return;
    }
    if (reviewedProducts.length === 0) return;

    setIsSaving(true);
    setError(null);
    try {
      for (let i = 0; i < reviewedProducts.length; i++) {
        const prod = reviewedProducts[i];
        setStatusText(
          `Сохраняем ${i + 1} из ${reviewedProducts.length}: ${prod.name}…`,
        );
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: prod.name,
            section: prod.section || null,
            images: prod.imageUrls,
            folderId: targetFolderId,
            variants: prod.variants.map((v, vIdx) => ({
              priceCNY: v.priceCNY,
              priceInUA: v.priceInUA || null,
              netPrice: v.netPrice || null,
              weight: v.weight || null,
              purchasedCount: 1,
              sellsCount: null,
              shippingUA: v.shippingUA || null,
              rateCNY,
              rateUSD,
              shippingType: v.shippingType,
              pddSearchQuery: prod.pddSearchQuery || null,
              isIncluded: true,
            })),
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `Ошибка сохранения "${prod.name}"`);
        }
      }

      router.push(`/?folderId=${targetFolderId}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ошибка при сохранении товаров",
      );
    } finally {
      setIsSaving(false);
      setStatusText("");
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="size-5 text-[var(--primary)]" />
            AI-импорт товаров
          </h1>
          <p className="text-[13px] text-[var(--muted-fg)] mt-0.5">
            Закиньте один или несколько скриншотов, дайте указания — AI обрежет
            фото, оценит вес и заполнит всё за вас
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)] text-[12px] font-mono-num text-[var(--muted-fg)]">
            <span>¥ {rateCNY.toFixed(2)} ₴</span>
            <span className="opacity-40">·</span>
            <span>$ {rateUSD.toFixed(2)} ₴</span>
          </div>

          <button
            type="button"
            onClick={() => setAiKeysOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/50 text-[13px] font-medium text-foreground cursor-pointer"
          >
            <KeyRound className="size-4 text-[var(--primary)]" />
            API-ключи и модель
          </button>
        </div>
      </div>

      {/* Main workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Dropzone & Queue */}
        <div className="lg:col-span-7 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFilesToQueue(Array.from(e.dataTransfer.files || []));
            }}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-[14px] border border-dashed border-[var(--border-subtle)] hover:border-[var(--primary)]/60 bg-[var(--surface)] p-6 text-center transition-colors cursor-pointer space-y-2.5"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                addFilesToQueue(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
            <div className="mx-auto size-11 rounded-[10px] bg-[var(--surface-2)] flex items-center justify-center text-[var(--primary)]">
              <Upload className="size-5" />
            </div>
            <div>
              <p className="text-[13px] font-medium text-foreground">
                Нажмите, перетащите скриншоты или вставьте (Ctrl+V)
              </p>
              <p className="text-[12px] text-[var(--subtle-fg)] mt-0.5">
                Можно добавить сразу пачку — каждое фото получит номер (#1, #2…)
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[11px] text-[var(--muted-fg)]">
              <Clipboard className="size-3" />
              Поддерживается вставка из буфера обмена
            </div>
          </div>

          {queue.length > 0 && (
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-foreground">
                  Очередь скриншотов ({queue.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
                    setQueue([]);
                  }}
                  className="text-[12px] text-[var(--muted-fg)] hover:text-destructive cursor-pointer"
                >
                  Очистить всё
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {queue.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex gap-3 p-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)]"
                  >
                    <div className="relative size-16 rounded-[8px] overflow-hidden shrink-0 bg-black/20">
                      <img
                        src={item.previewUrl}
                        alt={`Фото #${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono-num font-semibold text-white">
                        #{idx + 1}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-[11px] text-[var(--muted-fg)] truncate">
                          {item.file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromQueue(item.id)}
                          className="p-0.5 text-[var(--subtle-fg)] hover:text-destructive cursor-pointer shrink-0"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={item.note}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQueue((prev) =>
                            prev.map((q) =>
                              q.id === item.id ? { ...q, note: val } : q,
                            ),
                          );
                        }}
                        placeholder="Пометка (напр. вес 1 кг)…"
                        className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-[11px] text-foreground placeholder:text-[var(--subtle-fg)] outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Settings & Instructions */}
        <div className="lg:col-span-5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4 h-fit">
          <h2 className="text-[14px] font-semibold text-foreground">
            Параметры и указания для AI
          </h2>

          <div className="grid grid-cols-2 gap-3 text-[12px]">
            <div className="col-span-2">
              <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                Папка
              </label>
              <select
                value={targetFolderId}
                onChange={(e) => setTargetFolderId(e.target.value)}
                className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-foreground outline-none focus:border-[var(--primary)]"
              >
                {initialFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                Доставка
              </label>
              <select
                value={shippingChoice}
                onChange={(e) =>
                  setShippingChoice(e.target.value as ShippingChoice)
                }
                className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-2 text-foreground outline-none focus:border-[var(--primary)]"
              >
                <option value="auto">Авто (AI по весу)</option>
                <option value="sea">Всё Море ($7.3/кг)</option>
                <option value="air">Всё Авиа ($18.5/кг)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                  Запас (г)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  value={weightBuffer}
                  onChange={(e) => setWeightBuffer(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--muted-fg)] mb-1">
                  Наценка (×)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={markup}
                  onChange={(e) => setMarkup(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[12px] text-[var(--muted-fg)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoCrop}
              onChange={(e) => setAutoCrop(e.target.checked)}
              className="rounded"
            />
            Автоматически обрезать фото со скриншотов
          </label>

          <div className="space-y-2">
            <label className="block text-[11px] text-[var(--muted-fg)]">
              Указания для нейросети (необязательно)
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Например: 2 и 3 фото объедини в один костюм, все джинсы морем, ракетка весит 1 кг…"
              className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[12px] text-foreground placeholder:text-[var(--subtle-fg)] outline-none focus:border-[var(--primary)] resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                "Объедини 2 и 3 фото в один товар",
                "Всё морем",
                "Всё авиа",
                "Джинсы и обувь тяжёлые",
              ].map((hint) => (
                <button
                  key={hint}
                  type="button"
                  onClick={() =>
                    setInstructions((prev) =>
                      prev.trim() ? `${prev.trim()}, ${hint.toLowerCase()}` : hint,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[11px] text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
                >
                  <Plus className="size-2.5" />
                  {hint}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleStartBackgroundJob}
              disabled={isStartingBg || isAnalyzing || isSaving || queue.length === 0}
              className="w-full py-2.5 px-4 rounded-[9px] bg-[var(--primary)] hover:opacity-90 text-white text-[13px] font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 transition-opacity"
            >
              {isStartingBg ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {statusText || "Запускаем…"}
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  Запустить в фоне ({queue.length})
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isAnalyzing || isStartingBg || isSaving || queue.length === 0}
              className="w-full py-2 px-4 rounded-[9px] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[12px] font-medium text-foreground disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 transition-colors"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  {statusText || "Анализируем…"}
                </>
              ) : (
                "Сначала проверить и отредактировать вручную"
              )}
            </button>
          </div>

          {bgSuccessMsg && (
            <div className="flex items-start gap-2 text-[12px] text-[var(--success)] bg-[var(--success)]/10 border border-[var(--success)]/25 rounded-[9px] px-3 py-2.5">
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
              <span>{bgSuccessMsg}</span>
            </div>
          )}

          {error && (
            <div className="space-y-2 text-[12px] text-destructive bg-destructive/10 border border-destructive/25 rounded-[9px] px-3 py-2.5">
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

      {/* Background Jobs History */}
      {jobs.length > 0 && (
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-[var(--primary)]" />
              <h2 className="text-[14px] font-semibold text-foreground">
                Фоновые задачи ({jobs.length})
              </h2>
            </div>
            {jobs.some((j) => j.status === "done" || j.status === "error") && (
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/ai/jobs", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({}),
                  });
                  loadJobs();
                }}
                className="text-[12px] text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
              >
                Очистить завершённые
              </button>
            )}
          </div>

          <div className="space-y-2">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-2.5 text-[12px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {(job.status === "pending" || job.status === "processing") && (
                    <Loader2 className="size-4 animate-spin text-[var(--primary)] shrink-0" />
                  )}
                  {job.status === "done" && (
                    <CheckCircle2 className="size-4 text-[var(--success)] shrink-0" />
                  )}
                  {job.status === "error" && (
                    <AlertCircle className="size-4 text-destructive shrink-0" />
                  )}

                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">
                      {job.status === "pending" && "В очереди…"}
                      {job.status === "processing" &&
                        `AI обрабатывает ${job.totalImages} фото…`}
                      {job.status === "done" &&
                        `Готово: создано ${job.createdCount} товаров из ${job.totalImages} фото`}
                      {job.status === "error" &&
                        (job.errorMessage || "Ошибка обработки")}
                    </p>
                    <p className="text-[11px] text-[var(--subtle-fg)] truncate">
                      Папка: {job.folderName}
                      {job.provider ? ` · ${job.provider}` : ""}
                    </p>
                  </div>
                </div>

                {job.status === "done" && (
                  <button
                    type="button"
                    onClick={() => router.push(`/?folderId=${job.folderId}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/50 text-[11px] font-medium text-foreground cursor-pointer shrink-0"
                  >
                    Открыть папку
                    <ExternalLink className="size-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reviewed Products */}
      {reviewedProducts.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-[var(--success)]" />
              <h2 className="text-[15px] font-semibold text-foreground">
                Распознано товаров: {reviewedProducts.length}
              </h2>
              {providerUsed && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--muted-fg)]">
                  {providerUsed}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[9px] bg-[var(--success)] hover:opacity-90 text-white text-[13px] font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {statusText || "Сохраняем…"}
                </>
              ) : (
                <>
                  Сохранить все в папку ({reviewedProducts.length})
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </div>

          <div className="space-y-3">
            {reviewedProducts.map((prod) => (
              <div
                key={prod.id}
                className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
              >
                <div className="flex items-start gap-4">
                  <div className="flex gap-2 shrink-0">
                    {prod.imageUrls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={prod.name}
                        className="size-16 rounded-[9px] object-cover border border-[var(--border-subtle)]"
                      />
                    ))}
                  </div>

                  <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-[var(--subtle-fg)] mb-1">
                        Название
                      </label>
                      <input
                        type="text"
                        value={prod.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setReviewedProducts((prev) =>
                            prev.map((p) =>
                              p.id === prod.id ? { ...p, name: val } : p,
                            ),
                          );
                        }}
                        className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-1.5 text-[13px] font-medium text-foreground outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-[var(--subtle-fg)] mb-1">
                        Секция
                      </label>
                      <select
                        value={prod.section}
                        onChange={(e) => {
                          const val = e.target.value as ProductSectionKey | "";
                          setReviewedProducts((prev) =>
                            prev.map((p) =>
                              p.id === prod.id ? { ...p, section: val } : p,
                            ),
                          );
                        }}
                        className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[12px] text-foreground outline-none focus:border-[var(--primary)]"
                      >
                        <option value="">Авто / Без секции</option>
                        {PRODUCT_SECTIONS.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-[var(--subtle-fg)] mb-1">
                        Запрос Pinduoduo
                      </label>
                      <input
                        type="text"
                        value={prod.pddSearchQuery}
                        onChange={(e) => {
                          const val = e.target.value;
                          setReviewedProducts((prev) =>
                            prev.map((p) =>
                              p.id === prod.id
                                ? { ...p, pddSearchQuery: val }
                                : p,
                            ),
                          );
                        }}
                        className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-1.5 text-[12px] text-foreground outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setReviewedProducts((prev) =>
                        prev.filter((p) => p.id !== prod.id),
                      )
                    }
                    title="Удалить из списка"
                    className="p-1.5 rounded-[8px] text-[var(--subtle-fg)] hover:text-destructive hover:bg-destructive/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                {/* Variants */}
                <div className="space-y-2">
                  {prod.variants.map((v, vIdx) => (
                    <div
                      key={vIdx}
                      className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center p-2.5 rounded-[10px] bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[12px]"
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-[11px] font-medium text-[var(--muted-fg)]">
                          {v.label}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[10px] text-[var(--subtle-fg)]">
                          Закупка (¥)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={v.priceCNY}
                          onChange={(e) =>
                            updateVariantField(
                              prod.id,
                              vIdx,
                              "priceCNY",
                              parseFloat(e.target.value) || 0,
                            )
                          }
                          className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 font-mono-num text-foreground outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-[var(--subtle-fg)]">
                          Вес (г)
                        </label>
                        <input
                          type="number"
                          step="10"
                          value={v.weight}
                          onChange={(e) =>
                            updateVariantField(
                              prod.id,
                              vIdx,
                              "weight",
                              parseInt(e.target.value, 10) || 0,
                            )
                          }
                          className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 font-mono-num text-foreground outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-[var(--subtle-fg)]">
                          Доставка
                        </label>
                        <select
                          value={v.shippingType}
                          onChange={(e) =>
                            updateVariantField(
                              prod.id,
                              vIdx,
                              "shippingType",
                              e.target.value as "air" | "sea",
                            )
                          }
                          className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-foreground outline-none"
                        >
                          <option value="sea">Море</option>
                          <option value="air">Авиа</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] text-[var(--subtle-fg)]">
                          Дост. (₴)
                        </label>
                        <div className="px-2 py-1 font-mono-num text-[var(--muted-fg)]">
                          {v.shippingUA.toFixed(2)} ₴
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-[var(--subtle-fg)]">
                          Продажа (₴)
                        </label>
                        <input
                          type="number"
                          value={v.priceInUA}
                          onChange={(e) =>
                            updateVariantField(
                              prod.id,
                              vIdx,
                              "priceInUA",
                              parseFloat(e.target.value) || 0,
                            )
                          }
                          className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 font-mono-num font-semibold text-foreground outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <AiKeysModal isOpen={aiKeysOpen} onClose={() => setAiKeysOpen(false)} />
    </div>
  );
}
