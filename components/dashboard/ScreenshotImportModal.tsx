"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Scan, Upload, Loader2, X, Clipboard } from "lucide-react";

interface ScreenshotImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedFolderId?: string | null;
}

export function ScreenshotImportModal({
  isOpen,
  onClose,
  selectedFolderId,
}: ScreenshotImportModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = async (file: File) => {
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) {
        throw new Error("Не удалось загрузить изображение");
      }
      const uploadData = await uploadRes.json();
      const imageUrl = uploadData.secure_url || uploadData.url;

      const parseRes = await fetch("/api/ai/parse-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl }),
      });
      const parseData = await parseRes.json();

      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          "pdd_screenshot_prefill",
          JSON.stringify({
            imageUrl,
            parsed: parseData.data || {},
          }),
        );
      }

      onClose();
      const params = new URLSearchParams();
      if (selectedFolderId) params.set("folderId", selectedFolderId);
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
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            processFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isOpen, selectedFolderId]);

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
            <Scan className="size-4 text-[var(--primary)]" />
            <h2 className="text-[15px] font-semibold text-foreground">
              Импорт со скриншота
            </h2>
          </div>
          <button
            type="button"
            onClick={() => !isLoading && onClose()}
            className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith("image/")) {
                processFile(file);
              }
            }}
            onClick={() => !isLoading && fileInputRef.current?.click()}
            className="border border-dashed border-[var(--border-subtle)] hover:border-[var(--primary)]/60 rounded-[12px] bg-[var(--surface-2)] p-8 text-center transition-colors cursor-pointer space-y-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processFile(file);
              }}
            />

            {isLoading ? (
              <div className="flex flex-col items-center gap-2.5">
                <Loader2 className="size-7 animate-spin text-[var(--primary)]" />
                <p className="text-[13px] font-medium text-foreground">
                  Загружаем и распознаём скриншот…
                </p>
              </div>
            ) : (
              <>
                <div className="mx-auto size-11 rounded-[10px] bg-[var(--surface-3)] flex items-center justify-center text-[var(--primary)]">
                  <Upload className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-[13px] font-medium text-foreground">
                    Нажмите, перетащите или вставьте (Ctrl+V)
                  </p>
                  <p className="text-[12px] text-[var(--subtle-fg)]">
                    AI автоматически распознает название, цену в ¥ и фото
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--muted-fg)]">
                  <Clipboard className="size-3" />
                  Скриншот из Pinduoduo
                </div>
              </>
            )}
          </div>

          {error && (
            <p className="text-[12px] text-destructive bg-destructive/10 border border-destructive/20 rounded-[8px] px-3 py-2">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
