"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Fuse from "fuse.js";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import type { SidebarFolder, SidebarNavSection } from "@/components/layout/Sidebar";
import { Summary } from "./Summary";
import { ProductGrid } from "./ProductGrid";
import type { ProductUI, ProductVariantUI } from "./ProductCard";
import { PriceManagementModal } from "./PriceManagementModal";
import { SORT_ITEMS } from "./SortToolbar";
import { ScreenshotImportModal } from "./ScreenshotImportModal";
import { QuickSaleModal } from "@/components/product/QuickSaleModal";
import { sortProducts, type SortKey, type SortDirection } from "@/lib/sorting";
import { getFolderColor, pluralizeRu } from "@/lib/product-finance";
import {
  Archive,
  Package,
  FolderOpen,
  Plus,
  X,
  FolderInput,
  Copy,
  Loader2,
  Scan,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  List,
  Coins,
  Check,
} from "lucide-react";

interface DashboardClientProps {
  initialProducts: ProductUI[];
  globalRate?: number;
  globalUsdRate?: number;
  initialFolderId?: string | null;
  initialActiveTab?: "active" | "archive";
}

export function DashboardClient({
  initialProducts,
  globalRate,
  globalUsdRate,
  initialFolderId = null,
  initialActiveTab = "active",
}: DashboardClientProps) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductUI[]>(initialProducts);
  const [role, setRole] = useState<string>("admin");
  const [hideLockedFolders, setHideLockedFolders] = useState<boolean>(false);

  const [selectedIds, setSelectedIds] = useState<Set<string | number>>(
    () => new Set(),
  );
  const [activeTab, setActiveTab] = useState<"active" | "archive">(
    initialActiveTab,
  );
  const [catalogOnlyMode, setCatalogOnlyMode] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [folders, setFolders] = useState<SidebarFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    initialFolderId,
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  // Sorting
  const [sortBy, setSortBy] = useState<SortKey>("default");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  // Folder dropdown in toolbar
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const folderMenuRef = useRef<HTMLDivElement>(null);

  // Bulk folder dropdown
  const [showBulkFolderDropdown, setShowBulkFolderDropdown] = useState(false);
  const bulkFolderRef = useRef<HTMLDivElement>(null);

  // Modals
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [isScreenshotModalOpen, setIsScreenshotModalOpen] = useState(false);
  const [quickSaleProduct, setQuickSaleProduct] = useState<ProductUI | null>(
    null,
  );

  const [productToCopy, setProductToCopy] = useState<ProductUI | null>(null);
  const [copyName, setCopyName] = useState("");
  const [selectedFolderIdForCopy, setSelectedFolderIdForCopy] = useState("");
  const [isSubmittingCopy, setIsSubmittingCopy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedRole = localStorage.getItem("site_role");
    if (savedRole) setRole(savedRole);
    setHideLockedFolders(localStorage.getItem("hide_locked_folders") === "true");
    const savedView = localStorage.getItem("dashboard_view_mode");
    if (savedView === "grid" || savedView === "list") {
      setViewMode(savedView);
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "products") {
      setCatalogOnlyMode(true);
    }
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
      if (folderMenuRef.current && !folderMenuRef.current.contains(e.target as Node)) {
        setFolderMenuOpen(false);
      }
      if (bulkFolderRef.current && !bulkFolderRef.current.contains(e.target as Node)) {
        setShowBulkFolderDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const toggleHideLockedFolders = useCallback(() => {
    setHideLockedFolders((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("hide_locked_folders", String(next));
      }
      return next;
    });
  }, []);

  const updateFolderId = useCallback((id: string | null) => {
    setSelectedFolderId(id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id === null) url.searchParams.delete("folderId");
      else url.searchParams.set("folderId", id);
      window.history.replaceState(null, "", url.pathname + url.search);
      sessionStorage.setItem("selectedFolderId", id === null ? "null" : id);
    }
  }, []);

  const updateActiveTab = useCallback((tab: "active" | "archive") => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("activeTab", tab);
      window.history.replaceState(null, "", url.pathname + url.search);
      sessionStorage.setItem("activeTab", tab);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    let folderId = params.get("folderId");
    let tab = params.get("activeTab") as "active" | "archive" | null;
    let updated = false;

    if (!folderId) {
      const savedFolder = sessionStorage.getItem("selectedFolderId");
      if (savedFolder && savedFolder !== "null") {
        folderId = savedFolder;
        setSelectedFolderId(folderId);
        updated = true;
      }
    } else {
      sessionStorage.setItem("selectedFolderId", folderId);
    }

    if (!tab) {
      const savedTab = sessionStorage.getItem("activeTab") as
        | "active"
        | "archive"
        | null;
      if (savedTab === "active" || savedTab === "archive") {
        tab = savedTab;
        setActiveTab(tab);
        updated = true;
      }
    } else {
      sessionStorage.setItem("activeTab", tab);
    }

    if (updated) {
      const url = new URL(window.location.href);
      if (folderId) url.searchParams.set("folderId", folderId);
      else url.searchParams.delete("folderId");
      if (tab) url.searchParams.set("activeTab", tab);
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  }, []);

  useEffect(() => {
    if (hideLockedFolders && selectedFolderId) {
      const selectedFolder = folders.find((f) => f.id === selectedFolderId);
      if (selectedFolder && !selectedFolder.allowedForSecondPassword) {
        updateFolderId(null);
      }
    }
  }, [hideLockedFolders, selectedFolderId, folders, updateFolderId]);

  useEffect(() => {
    fetch("/api/folders")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setFolders(data);
      })
      .catch(() => {});
  }, []);

  const visibleFolders = useMemo(() => {
    if (hideLockedFolders) {
      return folders.filter((f) => f.allowedForSecondPassword);
    }
    return folders;
  }, [folders, hideLockedFolders]);

  const folderColorMap = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f, idx) => {
      map.set(f.id, getFolderColor(f.id, idx));
    });
    return map;
  }, [folders]);

  const lockedFolderIds = useMemo(
    () =>
      new Set(
        folders.filter((f) => !f.allowedForSecondPassword).map((f) => f.id),
      ),
    [folders],
  );

  const visibleScopeProducts = useMemo(() => {
    if (!hideLockedFolders) return products;
    return products.filter(
      (p) => !p.folderId || !lockedFolderIds.has(p.folderId),
    );
  }, [products, hideLockedFolders, lockedFolderIds]);

  const activeProductsList = useMemo(
    () => visibleScopeProducts.filter((p) => !p.archive),
    [visibleScopeProducts],
  );
  const archiveProductsList = useMemo(
    () => visibleScopeProducts.filter((p) => Boolean(p.archive)),
    [visibleScopeProducts],
  );

  const tabProducts = useMemo(
    () => (activeTab === "active" ? activeProductsList : archiveProductsList),
    [activeTab, activeProductsList, archiveProductsList],
  );

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of tabProducts) {
      if (p.folderId) {
        counts[p.folderId] = (counts[p.folderId] || 0) + 1;
      }
    }
    return counts;
  }, [tabProducts]);

  const filteredProducts = useMemo(() => {
    if (debouncedSearchQuery.trim()) {
      return new Fuse(visibleScopeProducts, {
        keys: ["name", "folderName"],
        threshold: 0.3,
      })
        .search(debouncedSearchQuery.trim())
        .map((r) => r.item);
    }

    return tabProducts.filter((p) => {
      if (selectedFolderId === null) {
        if (role === "restricted") {
          return visibleFolders.some((f) => f.id === p.folderId);
        }
        return true;
      }
      return p.folderId === selectedFolderId;
    });
  }, [
    visibleScopeProducts,
    tabProducts,
    debouncedSearchQuery,
    selectedFolderId,
    role,
    visibleFolders,
  ]);

  const personalFolderIds = useMemo(
    () => new Set(folders.filter((f) => f.isPersonal).map((f) => f.id)),
    [folders],
  );

  const sortedProducts = useMemo(() => {
    const sorted = sortProducts(filteredProducts, sortBy, sortDirection, globalRate);
    if (folders.length === 0) return sorted;
    return sorted.map((p) => {
      const isPersonal = Boolean(p.folderId && personalFolderIds.has(p.folderId));
      return p.folderIsPersonal === isPersonal
        ? p
        : { ...p, folderIsPersonal: isPersonal };
    });
  }, [filteredProducts, sortBy, sortDirection, globalRate, folders.length, personalFolderIds]);

  // If user checked specific cards, scope KPI to selection; otherwise compute over all filtered products
  const summaryProducts = useMemo(() => {
    if (selectedIds.size === 0) return filteredProducts;
    const selected = filteredProducts.filter((p) => selectedIds.has(p.id));
    return selected.length > 0 ? selected : filteredProducts;
  }, [filteredProducts, selectedIds]);

  const toggleSelection = useCallback((id: string | number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = () => setSelectedIds(new Set());
  const selectAll = () =>
    setSelectedIds(new Set(sortedProducts.map((p) => p.id)));

  const bulkArchive = async (archiveValue: 1 | null) => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    try {
      const res = await fetch("/api/products/bulk-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, archive: archiveValue }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) =>
            selectedIds.has(p.id) ? { ...p, archive: archiveValue } : p,
          ),
        );
        clearSelection();
      }
    } catch (err) {
      console.error("Failed to update archive status", err);
    }
  };

  const bulkMoveToFolder = async (folderId: string | null) => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    const destFolder = folders.find((f) => f.id === folderId);
    try {
      const res = await fetch("/api/products/bulk-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, folderId }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) =>
            selectedIds.has(p.id)
              ? {
                  ...p,
                  folderId,
                  folderName: destFolder?.name || p.folderName,
                }
              : p,
          ),
        );
        clearSelection();
      }
    } catch (err) {
      console.error("Failed to move products to folder", err);
    }
  };

  const handleSingleArchiveToggle = useCallback(async (product: ProductUI) => {
    const nextArchive = product.archive ? null : 1;
    try {
      const res = await fetch("/api/products/bulk-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [product.id], archive: nextArchive }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === product.id ? { ...p, archive: nextArchive } : p,
          ),
        );
      }
    } catch {}
  }, []);

  const handleSingleDelete = useCallback(async (product: ProductUI) => {
    if (!confirm(`Удалить товар "${product.name}"?`)) return;
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(product.id);
          return next;
        });
      }
    } catch {}
  }, []);

  const handleOpenCopyModal = useCallback((product: ProductUI) => {
    setProductToCopy(product);
    setCopyName(product.name ? `${product.name} - Копия` : "Копия");
    setSelectedFolderIdForCopy(product.folderId || "");
    setIsCopyModalOpen(true);
  }, []);

  const handleConfirmCopy = async () => {
    if (!productToCopy) return;
    if (!copyName.trim()) {
      alert("Пожалуйста, введите название товара");
      return;
    }
    if (!selectedFolderIdForCopy) {
      alert("Пожалуйста, выберите папку назначения");
      return;
    }
    setIsSubmittingCopy(true);
    try {
      const res = await fetch(`/api/products/${productToCopy.id}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: copyName,
          folderId: selectedFolderIdForCopy,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to copy product");
      }
      const newProduct = await res.json();
      setIsCopyModalOpen(false);
      setProductToCopy(null);
      router.push(`/product/${newProduct.id}`);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Не удалось скопировать товар",
      );
    } finally {
      setIsSubmittingCopy(false);
    }
  };

  const handleBatchPricingUpdate = useCallback(
    (
      optimisticUpdates: Array<{
        productId: string | number;
        variant: ProductVariantUI;
      }>,
    ) => {
      setProducts((prevProducts) => {
        const updateMap = new Map<string | number, ProductVariantUI[]>();
        for (const item of optimisticUpdates) {
          const existing = updateMap.get(item.productId) || [];
          existing.push(item.variant);
          updateMap.set(item.productId, existing);
        }

        return prevProducts.map((p) => {
          const productUpdates = updateMap.get(p.id);
          if (!productUpdates || productUpdates.length === 0) return p;

          const updatedVariantsList = (p.variantsList || []).map((v) => {
            const match = productUpdates.find((u) => u.id === v.id);
            return match ? { ...v, ...match } : v;
          });

          let totalSpent = 0;
          let totalPurchased = 0;
          let totalSells = 0;
          let totalShipping = 0;
          let totalManagement = 0;
          let totalWeight = 0;
          let firstPriceCNY = p.priceCNY;
          let firstPriceInUA = p.priceInUA || 0;
          let firstNetPrice = p.netPrice;
          let hasSetFirst = false;

          updatedVariantsList.forEach((v) => {
            if (v.isIncluded === false) return;
            const actualRateCNY = v.rateCNY || globalRate || 1;
            const unitCost =
              (v.priceCNY || 0) * (actualRateCNY > 0 ? actualRateCNY : 1);
            const purchased = Number(v.purchasedCount) || 0;
            const goodsCost = unitCost * purchased;
            const shipping = Number(v.shippingUA) || 0;
            const management = Number(v.managementUAH) || 0;

            totalSpent += goodsCost + shipping + management;
            totalPurchased += purchased;
            totalSells += Number(v.sellsCount) || 0;
            totalShipping += shipping;
            totalManagement += management;
            totalWeight += (Number(v.weight) || 0) * purchased;

            if (!hasSetFirst) {
              firstPriceCNY = v.priceCNY || 0;
              firstPriceInUA = Number(v.priceInUA) || 0;
              firstNetPrice = v.netPrice ?? undefined;
              hasSetFirst = true;
            }
          });

          return {
            ...p,
            spent: totalSpent,
            priceCNY: firstPriceCNY,
            priceInUA: firstPriceInUA,
            netPrice: firstNetPrice,
            totalPurchased,
            sellsCount: totalSells,
            shippingUA: totalShipping || undefined,
            managementUAH: totalManagement || undefined,
            weight: totalWeight || null,
            variantsList: updatedVariantsList,
          };
        });
      });
    },
    [globalRate],
  );

  const handleQuickSaleSuccess = useCallback(
    (payload: {
      productId: string | number;
      variantId?: string;
      quantity: number;
      amount: number;
    }) => {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== payload.productId) return p;
          const updatedVariants = (p.variantsList || []).map((v, idx) => {
            if (payload.variantId ? v.id === payload.variantId : idx === 0) {
              return {
                ...v,
                sellsCount: (Number(v.sellsCount) || 0) + payload.quantity,
              };
            }
            return v;
          });
          return {
            ...p,
            income: (Number(p.income) || 0) + payload.amount,
            sellsCount: (Number(p.sellsCount) || 0) + payload.quantity,
            variantsList: updatedVariants,
          };
        }),
      );
    },
    [],
  );

  const handleSortSelect = (key: SortKey) => {
    if (key === "default") {
      setSortBy("default");
      setSortDirection("desc");
    } else if (sortBy === key) {
      setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDirection("desc");
    }
    setSortMenuOpen(false);
  };

  const handleSidebarSection = (section: SidebarNavSection) => {
    if (section === "overview") {
      setCatalogOnlyMode(false);
      updateActiveTab("active");
    } else if (section === "products") {
      setCatalogOnlyMode(true);
      updateActiveTab("active");
    } else if (section === "archive") {
      setCatalogOnlyMode(false);
      updateActiveTab("archive");
    } else if (section === "olx") {
      router.push("/olx");
    } else if (section === "ai-import") {
      router.push(
        selectedFolderId
          ? `/ai-import?folderId=${selectedFolderId}`
          : "/ai-import",
      );
    } else if (section === "calculator") {
      router.push("/calculator?from=/");
    }
  };

  const activeNavSection: SidebarNavSection =
    activeTab === "archive"
      ? "archive"
      : catalogOnlyMode
        ? "products"
        : "overview";

  const activeFolderObj = selectedFolderId
    ? visibleFolders.find((f) => f.id === selectedFolderId)
    : null;

  const activeSortLabel =
    sortBy === "default"
      ? "По умолчанию"
      : SORT_ITEMS.find((s) => s.key === sortBy)?.label || "Сортировка";

  const pageTitle =
    activeTab === "archive"
      ? "Архив"
      : catalogOnlyMode
        ? "Товары"
        : "Обзор";

  const toggleViewMode = (next: "grid" | "list") => {
    setViewMode(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("dashboard_view_mode", next);
    }
  };

  return (
    <AppShell
      activeSection={activeNavSection}
      onSelectSection={handleSidebarSection}
      folders={folders}
      onFoldersChange={setFolders}
      folderCounts={folderCounts}
      selectedFolderId={selectedFolderId}
      onSelectFolder={updateFolderId}
      activeCount={activeProductsList.length}
      archiveCount={archiveProductsList.length}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      hideLockedFolders={hideLockedFolders}
      onToggleHideLockedFolders={toggleHideLockedFolders}
      isAdmin={role === "admin"}
      onOpenPriceModal={() => setIsPriceModalOpen(true)}
    >
      <div className="space-y-5 max-w-[1320px] mx-auto">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[28px] font-semibold tracking-tight text-foreground leading-tight">
              {pageTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-[var(--muted-fg)]">
              <span>
                {activeProductsList.length} активных{" "}
                {pluralizeRu(
                  activeProductsList.length,
                  "товар",
                  "товара",
                  "товаров",
                )}
              </span>
              {globalRate ? (
                <span className="font-mono-num text-[var(--subtle-fg)]">
                  ¥ {globalRate.toFixed(2).replace(".", ",")} ₴
                </span>
              ) : null}
              {globalUsdRate ? (
                <span className="font-mono-num text-[var(--subtle-fg)]">
                  $ {globalUsdRate.toFixed(2).replace(".", ",")} ₴
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsPriceModalOpen(true)}
              title="Управление ценами"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[13px] font-medium text-[var(--muted-fg)] hover:text-foreground transition-colors cursor-pointer"
            >
              <Coins className="size-[15px] text-[var(--primary)]" />
              <span className="hidden xl:inline">Цены</span>
            </button>

            <button
              type="button"
              onClick={() =>
                router.push(
                  selectedFolderId
                    ? `/ai-import?folderId=${selectedFolderId}`
                    : "/ai-import",
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[13px] font-medium text-foreground transition-colors cursor-pointer"
            >
              <Scan className="size-[15px] text-[var(--primary)]" />
              AI-импорт
            </button>

            <button
              type="button"
              onClick={() => {
                const params = selectedFolderId
                  ? `?folderId=${selectedFolderId}`
                  : "";
                router.push(`/product${params}`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-[var(--primary)] text-[var(--primary-foreground)] text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus className="size-[15px]" />
              Добавить товар
            </button>
          </div>
        </header>

        {/* 3 KPI Cards (shown in Обзор / Архив, hidden in focused Товары mode) */}
        {!catalogOnlyMode && (
          <Summary
            products={summaryProducts}
            globalRate={globalRate}
            folderColorMap={folderColorMap}
            onOpenPriceModal={() => setIsPriceModalOpen(true)}
          />
        )}

        {/* Unified Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Active / Archive segmented switch */}
            <div className="inline-flex items-center rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)] p-1 gap-0.5">
              <button
                type="button"
                onClick={() => updateActiveTab("active")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer ${
                  activeTab === "active"
                    ? "bg-[var(--surface-3)] text-foreground"
                    : "text-[var(--muted-fg)] hover:text-foreground"
                }`}
              >
                <span>Активные</span>
                <span className="font-mono-num text-[12px] text-[var(--subtle-fg)]">
                  {activeProductsList.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => updateActiveTab("archive")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer ${
                  activeTab === "archive"
                    ? "bg-[var(--surface-3)] text-foreground"
                    : "text-[var(--muted-fg)] hover:text-foreground"
                }`}
              >
                <span>Архив</span>
                <span className="font-mono-num text-[12px] text-[var(--subtle-fg)]">
                  {archiveProductsList.length}
                </span>
              </button>
            </div>

            {/* Folder dropdown */}
            <div className="relative" ref={folderMenuRef}>
              <button
                type="button"
                onClick={() => setFolderMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-[7px] rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[13px] font-medium text-foreground transition-colors cursor-pointer"
              >
                {activeFolderObj ? (
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: folderColorMap.get(activeFolderObj.id),
                    }}
                  />
                ) : (
                  <FolderOpen className="size-3.5 text-[var(--muted-fg)]" />
                )}
                <span>{activeFolderObj ? activeFolderObj.name : "Все папки"}</span>
                <ChevronDown className="size-3.5 text-[var(--muted-fg)]" />
              </button>

              {folderMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-40 w-56 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[13px] max-h-72 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      updateFolderId(null);
                      setFolderMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${
                      selectedFolderId === null
                        ? "bg-[var(--surface-3)] text-foreground"
                        : "text-[var(--muted-fg)] hover:bg-[var(--surface-2)] hover:text-foreground"
                    }`}
                  >
                    <span>Все папки</span>
                    <span className="font-mono-num text-[11px] text-[var(--subtle-fg)]">
                      {tabProducts.length}
                    </span>
                  </button>
                  {visibleFolders.map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        updateFolderId(folder.id);
                        setFolderMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${
                        selectedFolderId === folder.id
                          ? "bg-[var(--surface-3)] text-foreground"
                          : "text-[var(--muted-fg)] hover:bg-[var(--surface-2)] hover:text-foreground"
                      }`}
                    >
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: folderColorMap.get(folder.id),
                        }}
                      />
                      <span className="flex-1 truncate">{folder.name}</span>
                      <span className="font-mono-num text-[11px] text-[var(--subtle-fg)]">
                        {folderCounts[folder.id] || 0}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bulk actions (shown only when 1+ items checked) */}
            {selectedIds.size > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pl-1">
                <span className="text-[12px] font-medium text-[var(--primary)] px-2 py-1 rounded-[7px] bg-[var(--primary)]/12">
                  Выбрано {selectedIds.size}
                </span>
                {activeTab === "active" ? (
                  <button
                    type="button"
                    onClick={() => bulkArchive(1)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-destructive/50 hover:text-destructive text-[12px] font-medium cursor-pointer"
                  >
                    <Archive className="size-3.5" />В архив
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => bulkArchive(null)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/50 text-[12px] font-medium cursor-pointer"
                  >
                    <Package className="size-3.5" />
                    Вернуть
                  </button>
                )}

                <div className="relative" ref={bulkFolderRef}>
                  <button
                    type="button"
                    onClick={() => setShowBulkFolderDropdown((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/50 text-[12px] font-medium cursor-pointer"
                  >
                    <FolderInput className="size-3.5" />В папку
                  </button>
                  {showBulkFolderDropdown && (
                    <div className="absolute left-0 top-full mt-1.5 z-40 w-48 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[12px]">
                      {visibleFolders.map((folder) => (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => {
                            bulkMoveToFolder(folder.id);
                            setShowBulkFolderDropdown(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
                        >
                          <span
                            className="size-2 rounded-full"
                            style={{
                              backgroundColor: folderColorMap.get(folder.id),
                            }}
                          />
                          <span className="truncate">{folder.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={selectAll}
                  className="px-2 py-1.5 rounded-[8px] text-[12px] text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
                >
                  Все
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
                  title="Снять выделение"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Sort dropdown + View switch */}
          <div className="flex items-center gap-2">
            <div className="relative" ref={sortMenuRef}>
              <button
                type="button"
                onClick={() => setSortMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-[7px] rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/40 text-[13px] font-medium text-foreground transition-colors cursor-pointer"
              >
                {sortBy === "default" ? (
                  <ArrowUpDown className="size-3.5 text-[var(--muted-fg)]" />
                ) : sortDirection === "desc" ? (
                  <ArrowDown className="size-3.5 text-[var(--primary)]" />
                ) : (
                  <ArrowUp className="size-3.5 text-[var(--primary)]" />
                )}
                <span>{activeSortLabel}</span>
                <ChevronDown className="size-3.5 text-[var(--muted-fg)]" />
              </button>

              {sortMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-40 w-56 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[13px]">
                  <button
                    type="button"
                    onClick={() => handleSortSelect("default")}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${
                      sortBy === "default"
                        ? "bg-[var(--surface-3)] text-foreground"
                        : "text-[var(--muted-fg)] hover:bg-[var(--surface-2)] hover:text-foreground"
                    }`}
                  >
                    <span>По умолчанию</span>
                    {sortBy === "default" && <Check className="size-3.5" />}
                  </button>
                  {SORT_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = sortBy === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleSortSelect(item.key)}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${
                          isActive
                            ? "bg-[var(--surface-3)] text-foreground"
                            : "text-[var(--muted-fg)] hover:bg-[var(--surface-2)] hover:text-foreground"
                        }`}
                      >
                        <Icon className="size-3.5 shrink-0" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {isActive &&
                          (sortDirection === "desc" ? (
                            <ArrowDown className="size-3.5 text-[var(--primary)]" />
                          ) : (
                            <ArrowUp className="size-3.5 text-[var(--primary)]" />
                          ))}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Grid / List toggle */}
            <div className="inline-flex items-center rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)] p-1 gap-0.5">
              <button
                type="button"
                onClick={() => toggleViewMode("grid")}
                title="Сетка"
                className={`p-1.5 rounded-[6px] transition-colors cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[var(--surface-3)] text-foreground"
                    : "text-[var(--muted-fg)] hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-[15px]" />
              </button>
              <button
                type="button"
                onClick={() => toggleViewMode("list")}
                title="Список"
                className={`p-1.5 rounded-[6px] transition-colors cursor-pointer ${
                  viewMode === "list"
                    ? "bg-[var(--surface-3)] text-foreground"
                    : "text-[var(--muted-fg)] hover:text-foreground"
                }`}
              >
                <List className="size-[15px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Products Grid / List */}
        <ProductGrid
          products={sortedProducts}
          viewMode={viewMode}
          selectedIds={selectedIds}
          onToggle={toggleSelection}
          onCopy={handleOpenCopyModal}
          onQuickSale={(p) => setQuickSaleProduct(p)}
          onArchiveToggle={handleSingleArchiveToggle}
          onDelete={handleSingleDelete}
          globalRate={globalRate}
          activeSortKey={sortBy}
          folderColorMap={folderColorMap}
        />
      </div>

      {/* Quick Sale Modal */}
      {quickSaleProduct && (
        <QuickSaleModal
          isOpen={Boolean(quickSaleProduct)}
          onClose={() => setQuickSaleProduct(null)}
          productId={quickSaleProduct.id}
          productName={quickSaleProduct.name}
          variants={
            quickSaleProduct.variantsList && quickSaleProduct.variantsList.length > 0
              ? quickSaleProduct.variantsList
              : [
                  {
                    priceCNY: quickSaleProduct.priceCNY,
                    priceInUA: quickSaleProduct.priceInUA,
                    netPrice: quickSaleProduct.netPrice,
                    purchasedCount: quickSaleProduct.totalPurchased,
                    sellsCount: quickSaleProduct.sellsCount,
                  },
                ]
          }
          onSuccess={handleQuickSaleSuccess}
        />
      )}

      {/* Screenshot Import Modal */}
      <ScreenshotImportModal
        isOpen={isScreenshotModalOpen}
        onClose={() => setIsScreenshotModalOpen(false)}
        selectedFolderId={selectedFolderId}
      />

      {/* Copy Product Modal */}
      {isCopyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => {
            setIsCopyModalOpen(false);
            setProductToCopy(null);
          }}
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
                onClick={() => {
                  setIsCopyModalOpen(false);
                  setProductToCopy(null);
                }}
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
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground focus:outline-none focus:border-[var(--primary)]"
                  value={copyName}
                  onChange={(e) => setCopyName(e.target.value)}
                  placeholder="Введите название…"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                  Папка назначения
                </label>
                <select
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground focus:outline-none focus:border-[var(--primary)]"
                  value={selectedFolderIdForCopy}
                  onChange={(e) => setSelectedFolderIdForCopy(e.target.value)}
                >
                  <option value="">Выберите папку назначения…</option>
                  {visibleFolders.map((f) => (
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
                onClick={() => {
                  setIsCopyModalOpen(false);
                  setProductToCopy(null);
                }}
                disabled={isSubmittingCopy}
                className="px-3.5 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface)] text-[13px] font-medium text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmCopy}
                disabled={isSubmittingCopy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-[9px] bg-[var(--primary)] text-[var(--primary-foreground)] text-[13px] font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {isSubmittingCopy && <Loader2 className="size-3.5 animate-spin" />}
                Создать копию
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Price Management Modal */}
      <PriceManagementModal
        isOpen={isPriceModalOpen}
        onClose={() => setIsPriceModalOpen(false)}
        products={visibleScopeProducts}
        globalRate={globalRate}
        folders={visibleFolders}
        currentFolderId={selectedFolderId}
        onSaveSuccess={handleBatchPricingUpdate}
      />
    </AppShell>
  );
}
