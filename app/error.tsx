"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    console.error("AppError boundary caught:", error);
  }, [error]);

  const handleRetry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5 text-center">
        <div className="mx-auto size-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <AlertTriangle className="size-6" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-foreground">
            Не удалось загрузить страницу
          </h2>
          <p className="text-sm text-muted-foreground">
            Произошла ошибка при загрузке данных с сервера. Попробуйте обновить
            страницу.
          </p>
        </div>

        {error.digest && (
          <div className="rounded-lg bg-muted/50 border border-border px-3 py-2 text-xs text-muted-foreground font-mono break-all">
            Код ошибки (digest): {error.digest}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
          <button
            type="button"
            onClick={handleRetry}
            disabled={isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className={`size-4 ${isPending ? "animate-spin" : ""}`} />
            {isPending ? "Обновление..." : "Попробовать снова"}
          </button>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
          >
            <Home className="size-4" />
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}
