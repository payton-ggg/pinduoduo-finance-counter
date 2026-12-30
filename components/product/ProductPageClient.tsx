"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Users,
  User,
  ExternalLink,
  Pencil,
  Check,
  MoreHorizontal,
  Image as ImageIcon,
  Plus,
  Wallet,
  TrendingUp,
  ShoppingBag,
  Package,
  Target,
  Layers,
  ArrowUpDown,
  MessageSquare,
  Copy,
  Archive,
  PackageOpen,
  Trash2,
  X,
  Loader2,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { OlxResearchDialog } from "./OlxResearchDialog";
import { QuickSaleModal } from "./QuickSaleModal";
import {
  calcProductTotals,
  calcVariantMetrics,
  calcPaybackSummary,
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
import { SectionIcon } from "@/components/dashboard/SectionIcon";

const ProductForm = dynamic(() => import("./ProductForm"), {
  loading: () => (
    <div className="flex items-center justify-center p-12">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]" />
    </div>
  ),
  ssr: false,
});

type ProductPageClientProps = {
  id: string;
  product: any;
  rates: { cny?: number; usd?: number };
};

export function ProductPageClient({
  id,
  product,
  rates,
}: ProductPageClientProps) {
  const router = useRouter();
  const [localProduct, setLocalProduct] = useState(product);
  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [formKey, setFormKey] = useState(0);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [isUnsavedModalOpen, setIsUnsavedModalOpen] = useState(false);

  const [activeImage, setActiveImage] = useState(0);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Dropdowns & Modals
  const [researchOpen, setResearchOpen] = useState(false);
  const researchRef = useRef<HTMLDivElement>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const [isOlxModalOpen, setIsOlxModalOpen] = useState(false);
  const [quickSaleVariantId, setQuickSaleVariantId] = useState<
    string | undefined
  >(undefined);
  const [isQuickSaleOpen, setIsQuickSaleOpen] = useState(false);

  // Copy modal
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");
  const [copyName, setCopyName] = useState("");
  const [isSubmittingCopy, setIsSubmittingCopy] = useState(false);

  // Inline Pinduoduo URL edit
  const [editingPddUrl, setEditingPddUrl] = useState(false);
  const [pddUrlDraft, setPddUrlDraft] = useState(
    product?.pinduoduoUrl || "",
  );
  const [savingPddUrl, setSavingPddUrl] = useState(false);

  // Delete state
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setLocalProduct(product);
    setPddUrlDraft(product?.pinduoduoUrl || "");
  }, [product]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (researchRef.current && !researchRef.current.contains(e.target as Node)) {
        setResearchOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const images: string[] = Array.isArray(localProduct?.images)
    ? localProduct.images
        .map((img: any) => (typeof img === "string" ? img : (img?.url ?? "")))
        .filter(Boolean)
    : [];
  const safeActiveImage = images[activeImage] ? activeImage : 0;
  const isPersonalFolder = Boolean(localProduct?.folder?.isPersonal);

  const variants: any[] = Array.isArray(localProduct?.variants)
    ? localProduct.variants
    : [];

  const incomes: any[] = Array.isArray(localProduct?.incomes)
    ? localProduct.incomes
    : [];

  const totals = calcProductTotals(variants, incomes, rates);
  const payback = calcPaybackSummary(
    totals.totalIncome,
    totals.totalCosts,
    totals.avgNetPrice,
  );

  const firstIncluded =
    variants.find((v) => v.isIncluded !== false) || variants[0] || {};
  const firstMetrics = calcVariantMetrics(firstIncluded, rates);

  const folderColor = getFolderColor(localProduct?.folderId);
  const createdDateStr = localProduct?.createdAt
    ? new Date(localProduct.createdAt).toLocaleDateString("ru-RU")
    : "";

  // Expense structure breakdown percentages
  const totalStructure =
    totals.totalGoodsCostUAH +
    totals.totalShippingUAH +
    totals.totalManagementUAH;
  const goodsPct =
    totalStructure > 0
      ? Math.round((totals.totalGoodsCostUAH / totalStructure) * 100)
      : 100;
  const shipPct =
    totalStructure > 0
      ? Math.round((totals.totalShippingUAH / totalStructure) * 100)
      : 0;
  const mgmtPct = Math.max(0, 100 - goodsPct - shipPct);

  const firstShippingLabel =
    firstIncluded?.shippingType === "sea"
      ? `Море · ${firstMetrics.shippingRatePerKgUSD} $/кг`
      : firstIncluded?.shippingType === "custom"
        ? `Своя · ${firstMetrics.shippingRatePerKgUSD} $/кг`
        : `Авиа · ${firstMetrics.shippingRatePerKgUSD} $/кг`;

  const handlePddSearch = () => {
    const query = firstIncluded?.pddSearchQuery || localProduct?.name || "";
    if (!query) return;
    const encodedQuery = encodeURIComponent(query);
    const appUrl = `pinduoduo://yangkeduo.com/search_result.html?search_key=${encodedQuery}`;
    const webUrl = `https://mobile.yangkeduo.com/search_result.html?search_key=${encodedQuery}`;
    const isMobile =
      typeof window !== "undefined" &&
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = appUrl;
      setTimeout(() => {
        if (!document.hidden) window.open(webUrl, "_blank");
      }, 1500);
    } else {
      window.open(webUrl, "_blank");
    }
  };

  const handlePhotoUpload = async (file: File) => {
    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const upRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!upRes.ok) throw new Error("Upload failed");
      const upData = await upRes.json();
      const imageUrl = upData.secure_url || upData.url;
      if (!imageUrl) throw new Error("Missing URL");

      const nextImages = [...images, imageUrl];
      const patchRes = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: nextImages }),
      });
      if (patchRes.ok) {
        const updated = await patchRes.json();
        setLocalProduct(updated);
        setActiveImage(nextImages.length - 1);
      }
    } catch {
      alert("Не удалось загрузить фото");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSavePddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPddUrl(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinduoduoUrl: pddUrlDraft.trim() || null }),
      });
      if (res.ok) {
        const updated = await res.json();
        setLocalProduct(updated);
        setEditingPddUrl(false);
      }
    } finally {
      setSavingPddUrl(false);
    }
  };

  const handleOpenCopyModal = async () => {
    setCopyName(localProduct?.name ? `${localProduct.name} - Копия` : "Копия");
    setSelectedFolderId(localProduct?.folderId || "");
    setIsCopyModalOpen(true);
    try {
      const res = await fetch("/api/folders");
      const data = await res.json();
      if (Array.isArray(data)) setFolders(data);
    } catch {}
  };

  const handleConfirmCopy = async () => {
    if (!copyName.trim() || !selectedFolderId) {
      alert("Укажите название и папку");
      return;
    }
    setIsSubmittingCopy(true);
    try {
      const res = await fetch(`/api/products/${id}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: copyName, folderId: selectedFolderId }),
      });
      if (!res.ok) throw new Error("Copy failed");
      const created = await res.json();
      setIsCopyModalOpen(false);
      router.push(`/product/${created.id}`);
      router.refresh();
    } catch {
      alert("Не удалось скопировать товар");
    } finally {
      setIsSubmittingCopy(false);
    }
  };

  const handleArchiveToggle = async () => {
    const nextArchive = localProduct?.archive ? null : 1;
    const res = await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archive: nextArchive }),
    });
    if (res.ok) {
      const updated = await res.json();
      setLocalProduct(updated);
    }
  };

  const handleSectionChange = async (section: ProductSectionKey | null) => {
    const res = await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section }),
    });
    if (res.ok) {
      const updated = await res.json();
      setLocalProduct(updated);
    }
  };

  const effectiveSection = getEffectiveSection(localProduct || {});
  const sectionMeta = getSectionMeta(effectiveSection);

  const handleDeleteProduct = async () => {
    if (!confirm(`Удалить товар "${localProduct?.name}"? Это действие необратимо.`)) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        alert("Не удалось удалить товар");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteIncome = async (incomeId: string) => {
    if (!confirm("Удалить запись о продаже?")) return;
    try {
      const res = await fetch("/api/incomes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: incomeId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Не удалось удалить запись");
      }
      setLocalProduct((prev: any) => ({
        ...prev,
        incomes: (prev.incomes || []).filter((i: any) => i.id !== incomeId),
      }));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка при удалении продажи");
    }
  };

  const handleQuickSaleSuccess = async () => {
    const res = await fetch(`/api/products/${id}`);
    if (res.ok) {
      const fresh = await res.json();
      setLocalProduct(fresh);
    }
    router.refresh();
  };

  const handleSwitchMode = (target: "preview" | "edit") => {
    if (mode === "edit" && target === "preview" && isFormDirty) {
      setIsUnsavedModalOpen(true);
      return;
    }
    setMode(target);
  };

  return (
    <AppShell activeSection="products">
      <div className="space-y-5 max-w-[1320px] mx-auto">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 text-[13px] flex-wrap">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="p-1.5 rounded-[7px] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-foreground transition-colors cursor-pointer"
            title="Назад к товарам"
          >
            <ArrowLeft className="size-3.5" />
          </button>
          <Link
            href="/"
            className="text-[var(--muted-fg)] hover:text-foreground transition-colors"
          >
            Товары
          </Link>
          {localProduct?.folder && (
            <>
              <ChevronRight className="size-3.5 text-[var(--subtle-fg)]" />
              <Link
                href={`/?folderId=${localProduct.folder.id}`}
                className="text-[var(--muted-fg)] hover:text-foreground transition-colors"
              >
                {localProduct.folder.name}
              </Link>
            </>
          )}
          <ChevronRight className="size-3.5 text-[var(--subtle-fg)]" />
          <span className="text-foreground font-medium truncate max-w-[260px]">
            {localProduct?.name}
          </span>
        </div>

        {/* Title & Single Action Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-tight text-foreground leading-tight truncate">
              {localProduct?.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-[12px]">
              {localProduct?.folder && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: `${folderColor}1f`,
                    color: folderColor,
                  }}
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: folderColor }}
                  />
                  {localProduct.folder.name}
                </span>
              )}
              <label className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--muted-fg)] hover:border-[var(--primary)]/40 transition-colors cursor-pointer">
                <SectionIcon
                  section={effectiveSection}
                  className="size-3 shrink-0"
                  style={sectionMeta ? { color: sectionMeta.color } : undefined}
                />
                <select
                  aria-label="Секция товара"
                  value={localProduct?.section || ""}
                  onChange={(e) =>
                    handleSectionChange(
                      (e.target.value || null) as ProductSectionKey | null,
                    )
                  }
                  className="bg-transparent text-[12px] font-medium text-foreground outline-none cursor-pointer"
                >
                  <option value="" className="bg-[var(--surface)] text-foreground">
                    {sectionMeta ? `Авто: ${sectionMeta.label}` : "Без секции"}
                  </option>
                  {PRODUCT_SECTIONS.map((sec) => (
                    <option
                      key={sec.key}
                      value={sec.key}
                      className="bg-[var(--surface)] text-foreground"
                    >
                      {sec.label}
                    </option>
                  ))}
                </select>
              </label>
              {createdDateStr && (
                <span className="inline-flex items-center gap-1.5 text-[var(--subtle-fg)]">
                  <Calendar className="size-[13px]" />
                  Добавлен {createdDateStr}
                </span>
              )}
              {localProduct?.folder?.isPersonal && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--primary)]/12 text-[var(--primary)] font-medium">
                  <User className="size-[13px]" />
                  Для себя
                </span>
              )}
              {localProduct?.folder?.allowedForSecondPassword && (
                <span className="inline-flex items-center gap-1.5 text-[var(--subtle-fg)]">
                  <Users className="size-[13px]" />
                  Видно гостю
                </span>
              )}
              {localProduct?.archive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] font-medium">
                  В архиве
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Исследовать dropdown */}
            <div className="relative" ref={researchRef}>
              <button
                type="button"
                onClick={() => setResearchOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[13px] font-medium text-foreground transition-colors cursor-pointer"
              >
                <ExternalLink className="size-[15px] text-[var(--muted-fg)]" />
                <span>Исследовать</span>
                <ChevronDown className="size-3.5 text-[var(--muted-fg)]" />
              </button>

              {researchOpen && (
                <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 z-40 w-52 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setResearchOpen(false);
                      setIsOlxModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                  >
                    <Search className="size-3.5 text-[var(--primary)]" />
                    Анализ цен на OLX
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResearchOpen(false);
                      if (localProduct?.pinduoduoUrl) {
                        window.open(localProduct.pinduoduoUrl, "_blank");
                      } else {
                        handlePddSearch();
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                  >
                    <ShoppingBag className="size-3.5 text-rose-400" />
                    {localProduct?.pinduoduoUrl
                      ? "Открыть товар на PDD"
                      : "Найти на Pinduoduo"}
                  </button>
                </div>
              )}
            </div>

            {/* Редактировать */}
            <button
              type="button"
              onClick={() =>
                handleSwitchMode(mode === "edit" ? "preview" : "edit")
              }
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[9px] border text-[13px] font-medium transition-colors cursor-pointer ${
                mode === "edit"
                  ? "bg-[var(--surface-3)] border-[var(--primary)]/50 text-foreground"
                  : "bg-[var(--surface-2)] border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-foreground"
              }`}
            >
              <Pencil className="size-[15px] text-[var(--muted-fg)]" />
              <span>{mode === "edit" ? "Готово" : "Редактировать"}</span>
            </button>

            {/* Отметить продажу */}
            <button
              type="button"
              onClick={() => {
                setQuickSaleVariantId(undefined);
                setIsQuickSaleOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[9px] bg-[var(--primary)] text-[var(--primary-foreground)] text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Check className="size-[15px]" />
              <span>Отметить продажу</span>
            </button>

            {/* More menu */}
            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className="p-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[var(--muted-fg)] hover:text-foreground transition-colors cursor-pointer"
                title="Дополнительно"
              >
                <MoreHorizontal className="size-4" />
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-40 w-48 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleOpenCopyModal();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                  >
                    <Copy className="size-3.5 text-[var(--muted-fg)]" />
                    Копировать
                  </button>
                  {variants.length > 1 && (
                    <Link
                      href={`/product/${id}/compare`}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground"
                    >
                      <ArrowUpDown className="size-3.5 text-[var(--muted-fg)]" />
                      Сравнить версии
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleArchiveToggle();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                  >
                    {localProduct?.archive ? (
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
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleDeleteProduct();
                    }}
                    disabled={isDeleting}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-destructive/15 text-destructive text-left cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    Удалить товар
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Edit Mode vs Unified Preview */}
        {mode === "edit" ? (
          <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
            <ProductForm
              key={formKey}
              id={id}
              initialData={localProduct}
              initialRates={rates}
              onValuesChange={(val) => {
                setLocalProduct((prev: any) => ({ ...prev, ...val }));
              }}
              onDirtyChange={setIsFormDirty}
              onCancel={() => handleSwitchMode("preview")}
              onSuccess={async () => {
                setIsFormDirty(false);
                const res = await fetch(`/api/products/${id}`);
                if (res.ok) {
                  setLocalProduct(await res.json());
                }
                setMode("preview");
                router.refresh();
              }}
            />
          </div>
        ) : (
          <>
            {/* Hero: Gallery + Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5">
              {/* Gallery */}
              <div className="space-y-2.5">
                <div
                  className="relative w-full aspect-square max-w-[340px] rounded-[14px] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center"
                  style={{
                    backgroundImage:
                      "linear-gradient(135deg, var(--surface-3) 0%, var(--surface) 85%)",
                  }}
                >
                  {images[safeActiveImage] ? (
                    <Image
                      src={images[safeActiveImage]}
                      alt={localProduct?.name || "Товар"}
                      fill
                      sizes="340px"
                      className="object-cover"
                    />
                  ) : (
                    <ImageIcon className="size-10 text-[var(--subtle-fg)] opacity-60" />
                  )}
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {images.map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      className={`relative h-[62px] w-[77px] rounded-[10px] overflow-hidden border transition-all cursor-pointer bg-[var(--surface-2)] ${
                        idx === safeActiveImage
                          ? "border-2 border-[var(--primary)]"
                          : "border-[var(--border-subtle)] opacity-70 hover:opacity-100"
                      }`}
                    >
                      <Image
                        src={url}
                        alt={`Фото ${idx + 1}`}
                        fill
                        sizes="77px"
                        className="object-cover"
                      />
                    </button>
                  ))}

                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) handlePhotoUpload(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={isUploadingPhoto}
                    title="Добавить фото"
                    className="h-[62px] w-[77px] rounded-[10px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/50 flex items-center justify-center text-[var(--muted-fg)] hover:text-foreground transition-colors cursor-pointer"
                  >
                    {isUploadingPhoto ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Plus className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Right Metrics Stack */}
              <div className="space-y-4 min-w-0">
                {/* 4 Top Stat Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[var(--muted-fg)] text-[13px] font-medium">
                      <Wallet className="size-[15px]" />
                      Вложено
                    </div>
                    <p className="font-mono-num text-[22px] font-semibold text-foreground leading-tight">
                      {formatUAH(Math.round(totals.totalCosts))}
                    </p>
                    <p className="text-[11px] text-[var(--subtle-fg)]">
                      закупка + доставка
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[var(--muted-fg)] text-[13px] font-medium">
                      <TrendingUp className="size-[15px]" />
                      Возвращено
                    </div>
                    <p className="font-mono-num text-[22px] font-semibold text-foreground leading-tight">
                      {formatUAH(Math.round(totals.totalIncome))}
                    </p>
                    <p className="text-[11px] text-[var(--subtle-fg)]">
                      чистыми с продаж
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[var(--muted-fg)] text-[13px] font-medium">
                      <ShoppingBag className="size-[15px]" />
                      Продано
                    </div>
                    <p className="font-mono-num text-[22px] font-semibold text-foreground leading-tight">
                      {totals.totalSells} из {totals.totalPurchased}
                    </p>
                    <p className="font-mono-num text-[11px] text-[var(--subtle-fg)]">
                      {totals.sellRatio.toFixed(0)}%
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[var(--muted-fg)] text-[13px] font-medium">
                      <Package className="size-[15px]" />
                      Остаток
                    </div>
                    <p className="font-mono-num text-[22px] font-semibold text-foreground leading-tight">
                      {totals.remainingStock} шт
                    </p>
                    <p className="text-[11px] text-[var(--subtle-fg)]">
                      на складе
                    </p>
                  </div>
                </div>

                {/* Payback & Profit Forecast */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Окупаемость */}
                  <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4 space-y-3.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-2 font-medium text-[var(--muted-fg)]">
                        <Target className="size-[15px]" />
                        Окупаемость
                      </span>
                      <span className="font-mono-num font-medium text-foreground">
                        {payback.paybackPercent.toFixed(0)}%
                      </span>
                    </div>

                    <div className="h-[8px] w-full rounded-[4px] bg-[var(--surface-3)] overflow-hidden">
                      <div
                        className="h-full rounded-[4px] bg-[var(--primary)] transition-all duration-500"
                        style={{
                          width: `${
                            payback.paybackPercent > 0
                              ? Math.max(2, payback.paybackPercent)
                              : 0
                          }%`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between font-mono-num text-[12px] text-[var(--muted-fg)]">
                      <span>{formatUAH(Math.round(totals.totalIncome))}</span>
                      <span>{formatUAH(Math.round(totals.totalCosts))}</span>
                    </div>

                    <div className="rounded-[10px] bg-[var(--surface-2)] px-3 py-2.5 text-[12px] text-[var(--muted-fg)]">
                      {isPersonalFolder ? (
                        <span>Личный товар — для себя, окупаемость не отслеживается</span>
                      ) : payback.remainingToBreakEven > 0 ? (
                        <>
                          До нуля осталось{" "}
                          <span className="font-mono-num text-foreground font-medium">
                            {formatUAH(Math.round(payback.remainingToBreakEven))}
                          </span>
                          {payback.unitsNeeded > 0 && totals.avgGrossPrice > 0
                            ? ` — это ${payback.unitsNeeded} ${pluralizeRu(
                                payback.unitsNeeded,
                                "продажа",
                                "продажи",
                                "продаж",
                              )} по ${formatUAH(Math.round(totals.avgGrossPrice))}`
                            : ""}
                        </>
                      ) : (
                        <span className="text-[var(--success)]">
                          Товар полностью окупился · чистый плюс{" "}
                          {formatUAH(Math.round(totals.netMargin), 0, true)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Прогноз прибыли */}
                  <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--muted-fg)]">
                        <TrendingUp className="size-[15px]" />
                        Прогноз прибыли
                      </span>
                      {isPersonalFolder ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--primary)]/15 text-[var(--primary)]">
                          Для себя
                        </span>
                      ) : (
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono-num text-[11px] font-medium ${
                            totals.roi >= 0
                              ? "bg-[var(--success)]/15 text-[var(--success)]"
                              : "bg-[var(--warning)]/15 text-[var(--warning)]"
                          }`}
                        >
                          ROI {totals.roi >= 0 ? "+" : ""}
                          {totals.roi.toLocaleString("ru-RU", {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                          %
                        </span>
                      )}
                    </div>

                    <p
                      className={`font-mono-num text-[28px] font-semibold leading-none ${
                        isPersonalFolder
                          ? "text-[var(--muted-fg)]"
                          : totals.potentialProfit >= 0
                            ? "text-[var(--success)]"
                            : "text-[var(--warning)]"
                      }`}
                    >
                      {isPersonalFolder ? "—" : formatUAH(totals.potentialProfit, 2, true)}
                    </p>

                    <p className="text-[12px] text-[var(--subtle-fg)]">
                      {isPersonalFolder
                        ? "Личная папка — перепродажа не планируется"
                        : totals.avgGrossPrice > 0
                          ? `если продать все ${totals.totalPurchased} шт по ${formatUAH(
                              Math.round(totals.avgGrossPrice),
                            )} (${formatUAH(Math.round(totals.avgNetPrice))} чистыми)`
                          : "Укажите цену продажи в версии, чтобы рассчитать прогноз"}
                    </p>
                  </div>
                </div>

                {/* Структура расходов */}
                <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4 space-y-3">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="inline-flex items-center gap-2 font-medium text-[var(--muted-fg)]">
                      <Wallet className="size-[15px]" />
                      Структура расходов
                    </span>
                    <span className="font-mono-num font-medium text-foreground">
                      Итого {formatUAH(totals.totalCosts, 2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-[3px] h-[8px] w-full rounded-[4px] overflow-hidden bg-[var(--surface-3)]">
                    {goodsPct > 0 && (
                      <div
                        className="h-full rounded-[4px] bg-[var(--primary)]"
                        style={{ flex: goodsPct }}
                      />
                    )}
                    {shipPct > 0 && (
                      <div
                        className="h-full rounded-[4px] bg-[#a78bfa]"
                        style={{ flex: shipPct }}
                      />
                    )}
                    {mgmtPct > 0 && totals.totalManagementUAH > 0 && (
                      <div
                        className="h-full rounded-[4px] bg-[var(--warning)]"
                        style={{ flex: mgmtPct }}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px]">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-[var(--primary)]" />
                      <span className="text-[var(--muted-fg)]">
                        Товар (закупка)
                      </span>
                      <span className="font-mono-num font-medium text-foreground">
                        {formatUAH(totals.totalGoodsCostUAH, 2)} · {goodsPct}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-[#a78bfa]" />
                      <span className="text-[var(--muted-fg)]">
                        Доставка · {firstShippingLabel} · {totals.totalWeight} г
                      </span>
                      <span className="font-mono-num font-medium text-foreground">
                        {formatUAH(totals.totalShippingUAH, 2)} · {shipPct}%
                      </span>
                    </div>
                    {totals.totalManagementUAH > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[var(--warning)]" />
                        <span className="text-[var(--muted-fg)]">
                          Менеджмент
                        </span>
                        <span className="font-mono-num font-medium text-foreground">
                          {formatUAH(totals.totalManagementUAH, 2)} · {mgmtPct}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Versions Table */}
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
              <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5">
                <Layers className="size-4 text-[var(--muted-fg)]" />
                <h2 className="text-[15px] font-semibold text-foreground">
                  Версии
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--surface-3)] font-mono-num text-[11px] font-medium text-[var(--muted-fg)]">
                  {variants.length}
                </span>
                <div className="flex-1" />
                {variants.length > 1 && (
                  <Link
                    href={`/product/${id}/compare`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[9px] text-[13px] font-medium text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <ArrowUpDown className="size-[15px]" />
                    Сравнить
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[13px] font-medium text-foreground transition-colors cursor-pointer"
                >
                  <Plus className="size-[15px]" />
                  Добавить версию
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-2)] border-t border-[var(--border-subtle)] text-left text-[11px] font-medium text-[var(--subtle-fg)] uppercase tracking-wider">
                      <th className="py-2.5 pl-5 pr-3">Вариант</th>
                      <th className="py-2.5 px-3">Закупка</th>
                      <th className="py-2.5 px-3">Доставка</th>
                      <th className="py-2.5 px-3">Себестоимость</th>
                      <th className="py-2.5 px-3">Цена продажи</th>
                      <th className="py-2.5 px-3">Маржа / шт</th>
                      <th className="py-2.5 px-3">Продано</th>
                      <th className="py-2.5 pr-4 pl-2 w-[64px]" />
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((v, idx) => {
                      const vm = calcVariantMetrics(v, rates);
                      const shipName =
                        v.shippingType === "sea"
                          ? "Море"
                          : v.shippingType === "custom"
                            ? "Своя"
                            : "Авиа";
                      const soldPct =
                        vm.purchased > 0
                          ? Math.min(100, (vm.sells / vm.purchased) * 100)
                          : 0;

                      return (
                        <tr
                          key={v.id || idx}
                          className={`border-t border-[var(--border-subtle)] ${
                            v.isIncluded === false ? "opacity-50" : ""
                          }`}
                        >
                          <td className="py-3.5 pl-5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <div className="relative size-9 rounded-[8px] bg-[var(--surface-3)] overflow-hidden shrink-0 flex items-center justify-center">
                                {images[0] ? (
                                  <Image
                                    src={images[0]}
                                    alt=""
                                    fill
                                    sizes="36px"
                                    className="object-cover"
                                  />
                                ) : (
                                  <span className="font-mono-num text-[12px] font-medium text-[var(--muted-fg)]">
                                    {idx + 1}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium text-foreground truncate">
                                  Версия {idx + 1}
                                  {v.isIncluded === false && (
                                    <span className="ml-1.5 text-[11px] text-[var(--subtle-fg)]">
                                      (исключена)
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-[var(--subtle-fg)] truncate max-w-[180px]">
                                  {v.pddSearchQuery || `${shipName} · ${vm.unitWeight} г`}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <p className="font-mono-num text-[13px] font-medium text-foreground">
                              {vm.priceCNY} ¥
                            </p>
                            <p className="text-[11px] text-[var(--subtle-fg)]">
                              {formatUAH(vm.purchaseUnitUAH, 2)} · курс{" "}
                              {vm.rateCNY ? vm.rateCNY.toFixed(2) : "—"}
                            </p>
                          </td>

                          <td className="py-3.5 px-3">
                            <p className="font-mono-num text-[13px] font-medium text-foreground">
                              {formatUAH(vm.unitShippingUAH, 2)}
                            </p>
                            <p className="text-[11px] text-[var(--subtle-fg)]">
                              {shipName} · {vm.unitWeight} г
                            </p>
                          </td>

                          <td className="py-3.5 px-3 font-mono-num text-[13px] font-medium text-foreground">
                            {formatUAH(vm.unitCostUAH, 2)}
                          </td>

                          <td className="py-3.5 px-3">
                            {localProduct?.folder?.isPersonal ? (
                              <span className="text-[12px] text-[var(--subtle-fg)]">
                                Скрыто (для себя)
                              </span>
                            ) : vm.priceInUA > 0 ? (
                              <>
                                <p className="font-mono-num text-[13px] font-medium text-foreground">
                                  {formatUAH(vm.priceInUA)}
                                </p>
                                <p className="text-[11px] text-[var(--subtle-fg)]">
                                  {formatUAH(Math.round(vm.actualNetPrice))}{" "}
                                  чистыми
                                </p>
                              </>
                            ) : (
                              <span className="text-[12px] text-[var(--warning)]">
                                Не указана
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-3">
                            {localProduct?.folder?.isPersonal ? (
                              <span className="text-[12px] text-[var(--subtle-fg)]">
                                —
                              </span>
                            ) : vm.actualNetPrice > 0 ? (
                              <>
                                <p
                                  className={`font-mono-num text-[13px] font-medium ${
                                    vm.unitMargin >= 0
                                      ? "text-[var(--success)]"
                                      : "text-[var(--warning)]"
                                  }`}
                                >
                                  {formatUAH(vm.unitMargin, 2, true)}
                                </p>
                                {vm.markupPercent !== null && (
                                  <p className="text-[11px] text-[var(--subtle-fg)]">
                                    наценка{" "}
                                    {vm.markupPercent.toLocaleString("ru-RU", {
                                      maximumFractionDigits: 1,
                                    })}
                                    %
                                  </p>
                                )}
                              </>
                            ) : (
                              <span className="text-[12px] text-[var(--subtle-fg)]">
                                —
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="w-[90px] space-y-1.5">
                              <p className="font-mono-num text-[13px] font-medium text-foreground">
                                {vm.sells} / {vm.purchased}
                              </p>
                              <div className="h-[4px] w-full rounded-[2px] bg-[var(--surface-3)] overflow-hidden">
                                <div
                                  className="h-full rounded-[2px] bg-[var(--primary)]"
                                  style={{ width: `${soldPct}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 pr-4 pl-2">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickSaleVariantId(v.id);
                                setIsQuickSaleOpen(true);
                              }}
                              title="Отметить продажу этой версии"
                              className="p-2 rounded-[9px] bg-[var(--primary)]/14 hover:bg-[var(--primary)]/25 text-[var(--primary)] transition-colors cursor-pointer"
                            >
                              <Plus className="size-[15px]" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={() => setMode("edit")}
                className="w-full flex items-center gap-2 px-5 py-3 border-t border-[var(--border-subtle)] text-[13px] text-[var(--subtle-fg)] hover:text-foreground hover:bg-[var(--surface-2)]/60 transition-colors cursor-pointer text-left"
              >
                <Plus className="size-3.5" />
                Новая версия — другой цвет, модель или партия
              </button>
            </div>

            {/* Bottom Row: Sales History + Details */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4">
              {/* История продаж */}
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4 flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--muted-fg)]">
                    <ShoppingBag className="size-[15px]" />
                    <span>История продаж</span>
                    {incomes.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[var(--surface-3)] font-mono-num text-[11px]">
                        {incomes.length}
                      </span>
                    )}
                  </div>
                  {incomes.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickSaleVariantId(undefined);
                          setIsQuickSaleOpen(true);
                        }}
                        className="text-[12px] font-medium text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        + Отметить продажу
                      </button>
                      <Link
                        href={`/olx?productId=${id}`}
                        className="text-[12px] font-medium text-[var(--muted-fg)] hover:text-foreground"
                      >
                        OLX-чат
                      </Link>
                    </div>
                  )}
                </div>

                {incomes.length === 0 ? (
                  <div className="flex-1 rounded-[10px] border border-dashed border-[var(--border-subtle)] py-6 px-4 flex flex-col items-center justify-center text-center gap-2">
                    <p className="text-[14px] font-medium text-foreground">
                      Продаж пока нет
                    </p>
                    <p className="text-[12px] text-[var(--subtle-fg)]">
                      Отмечайте вручную или прямо из OLX-чата
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickSaleVariantId(undefined);
                          setIsQuickSaleOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[9px] bg-[var(--primary)]/14 hover:bg-[var(--primary)]/24 text-[var(--primary)] text-[13px] font-medium transition-colors cursor-pointer"
                      >
                        <Check className="size-[15px]" />
                        Отметить продажу
                      </button>
                      <Link
                        href={`/olx?productId=${id}`}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-foreground text-[13px] font-medium transition-colors"
                      >
                        <MessageSquare className="size-[15px] text-[var(--muted-fg)]" />
                        Открыть OLX-чат
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {incomes.map((inc: any) => (
                      <div
                        key={inc.id}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-[10px] bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[13px]"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="size-2 rounded-full bg-[var(--success)]" />
                          <span className="text-[var(--muted-fg)]">
                            {new Date(inc.createdAt).toLocaleString("ru-RU", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num font-semibold text-[var(--success)]">
                            {formatUAH(Number(inc.amount) || 0, 0, true)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteIncome(inc.id)}
                            className="p-1 rounded hover:bg-destructive/15 text-[var(--subtle-fg)] hover:text-destructive transition-colors cursor-pointer"
                            title="Удалить запись"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Детали */}
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4 space-y-3 text-[12px]">
                <p className="text-[13px] font-medium text-[var(--muted-fg)]">
                  Детали
                </p>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--muted-fg)]">Pinduoduo</span>
                  {editingPddUrl ? (
                    <form
                      onSubmit={handleSavePddUrl}
                      className="flex items-center gap-1"
                    >
                      <input
                        autoFocus
                        type="url"
                        value={pddUrlDraft}
                        onChange={(e) => setPddUrlDraft(e.target.value)}
                        placeholder="https://..."
                        className="w-40 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2 py-1 text-[12px] text-foreground outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingPddUrl}
                        className="p-1 text-[var(--success)] cursor-pointer"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPddUrl(false)}
                        className="p-1 text-[var(--muted-fg)] cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </form>
                  ) : localProduct?.pinduoduoUrl ? (
                    <div className="flex items-center gap-2">
                      <a
                        href={localProduct.pinduoduoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                      >
                        Открыть ссылку
                        <ExternalLink className="size-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setEditingPddUrl(true)}
                        className="text-[var(--subtle-fg)] hover:text-foreground cursor-pointer"
                        title="Изменить ссылку"
                      >
                        <Pencil className="size-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingPddUrl(true)}
                      className="text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      Добавить ссылку
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--muted-fg)]">
                    Курс при закупке
                  </span>
                  <span className="font-mono-num font-medium text-foreground">
                    ¥ {firstMetrics.rateCNY ? firstMetrics.rateCNY.toFixed(2) : "—"} · ${" "}
                    {firstMetrics.rateUSD ? firstMetrics.rateUSD.toFixed(2) : "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--muted-fg)]">Доставка</span>
                  <span className="font-mono-num font-medium text-foreground">
                    {firstShippingLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--muted-fg)]">Комиссия OLX</span>
                  <span className="font-mono-num font-medium text-foreground">
                    3% + {firstIncluded?.commissionFlat ?? 30} ₴
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--muted-fg)]">Общий вес</span>
                  <span className="font-mono-num font-medium text-foreground">
                    {totals.totalWeight >= 1000
                      ? `${(totals.totalWeight / 1000).toFixed(2)} кг`
                      : `${totals.totalWeight} г`}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Quick Sale Modal */}
      <QuickSaleModal
        isOpen={isQuickSaleOpen}
        onClose={() => setIsQuickSaleOpen(false)}
        productId={id}
        productName={localProduct?.name || "Товар"}
        variants={variants}
        initialVariantId={quickSaleVariantId}
        onSuccess={handleQuickSaleSuccess}
      />

      {/* OLX Research Modal */}
      <OlxResearchDialog
        isOpen={isOlxModalOpen}
        onClose={() => setIsOlxModalOpen(false)}
        productId={id}
        productName={localProduct?.name || "Товар"}
        variants={variants}
        onSuccess={() => router.refresh()}
      />

      {/* Copy Modal */}
      {isCopyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => setIsCopyModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
              <h2 className="text-[15px] font-semibold flex items-center gap-2 text-foreground">
                <Copy className="size-4 text-[var(--primary)]" />
                Копировать товар
              </h2>
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                  Название копии
                </label>
                <input
                  type="text"
                  value={copyName}
                  onChange={(e) => setCopyName(e.target.value)}
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                  Папка назначения
                </label>
                <select
                  value={selectedFolderId}
                  onChange={(e) => setSelectedFolderId(e.target.value)}
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                >
                  <option value="">Выберите папку…</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2 bg-[var(--surface-2)]">
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="px-3.5 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface)] text-[13px] font-medium text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmCopy}
                disabled={isSubmittingCopy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-[9px] bg-[var(--primary)] text-[var(--primary-foreground)] text-[13px] font-semibold cursor-pointer"
              >
                {isSubmittingCopy && <Loader2 className="size-3.5 animate-spin" />}
                Создать копию
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Edit Guard Modal */}
      {isUnsavedModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => setIsUnsavedModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[15px] font-semibold text-foreground">
              Есть несохранённые изменения
            </h3>
            <p className="text-[13px] text-[var(--muted-fg)]">
              Выйти из режима редактирования без сохранения?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsUnsavedModalOpen(false)}
                className="px-3.5 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[13px] font-medium cursor-pointer"
              >
                Остаться
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalProduct(product);
                  setFormKey((k) => k + 1);
                  setIsFormDirty(false);
                  setIsUnsavedModalOpen(false);
                  setMode("preview");
                }}
                className="px-3.5 py-2 rounded-[9px] bg-destructive text-destructive-foreground text-[13px] font-semibold cursor-pointer"
              >
                Сбросить и выйти
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
