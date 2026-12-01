"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Fuse from "fuse.js";
import { Search, X, Package, ArrowRight, Loader2 } from "lucide-react";
import { getFolderColor } from "@/lib/product-finance";

type QuickSearchProduct = {
  id: string;
  name: string;
  images?: string[];
  folderId?: string | null;
  folder?: { id: string; name: string } | null;
  archive?: number | null;
};

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  products?: QuickSearchProduct[];
}

export function CommandSearchModal({
  isOpen,
  onClose,
  products: propProducts,
}: CommandSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [fetchedProducts, setFetchedProducts] = useState<QuickSearchProduct[]>([]);
  const [loading, setLoading] = useState(false);

  const items = propProducts ?? fetchedProducts;

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      return;
    }
    setTimeout(() => inputRef.current?.focus(), 20);

    if (!propProducts && fetchedProducts.length === 0) {
      setLoading(true);
      fetch("/api/products")
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          if (Array.isArray(data)) {
            setFetchedProducts(data);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [isOpen, propProducts, fetchedProducts.length]);

  const fuse = useMemo(
    () =>
      new Fuse(items, {
        keys: ["name", "folder.name"],
        threshold: 0.35,
      }),
    [items],
  );

  const results = useMemo(() => {
    if (!query.trim()) return items.slice(0, 8);
    return fuse.search(query.trim()).slice(0, 10).map((r) => r.item);
  }, [items, fuse, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-[var(--border-subtle)]">
          <Search className="size-4 text-[var(--muted-fg)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && results[0]) {
                router.push(`/product/${results[0].id}`);
                onClose();
              }
            }}
            placeholder="Быстрый поиск товара или папки…"
            className="flex-1 bg-transparent text-[14px] text-foreground placeholder:text-[var(--subtle-fg)] focus:outline-none"
          />
          {loading && <Loader2 className="size-4 animate-spin text-[var(--muted-fg)]" />}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[6px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[var(--subtle-fg)]">
              Ничего не найдено
            </div>
          ) : (
            results.map((item) => {
              const folderName = item.folder?.name;
              const thumb = item.images?.[0];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    router.push(`/product/${item.id}`);
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 px-2.5 py-2 rounded-[8px] text-left hover:bg-[var(--surface-2)] transition-colors group cursor-pointer"
                >
                  <div className="size-9 rounded-[7px] bg-[var(--surface-2)] border border-[var(--border-subtle)] overflow-hidden shrink-0 flex items-center justify-center">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <Package className="size-4 text-[var(--subtle-fg)]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-foreground truncate">
                      {item.name}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--muted-fg)]">
                      {folderName && (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="size-1.5 rounded-full"
                            style={{
                              backgroundColor: getFolderColor(item.folderId),
                            }}
                          />
                          {folderName}
                        </span>
                      )}
                      {item.archive ? (
                        <span className="text-[var(--warning)]">Архив</span>
                      ) : null}
                    </div>
                  </div>
                  <ArrowRight className="size-3.5 text-[var(--subtle-fg)] opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
