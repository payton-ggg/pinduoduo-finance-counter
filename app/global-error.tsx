"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("GlobalError boundary caught:", error);
  }, [error]);

  return (
    <html lang="ru">
      <body className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4 text-center">
          <h2 className="text-lg font-bold">Критическая ошибка приложения</h2>
          <p className="text-sm text-muted-foreground">
            Не удалось отобразить страницу. Попробуйте повторить запрос или
            перезагрузить вкладку.
          </p>
          {error.digest && (
            <div className="rounded-lg bg-muted/50 border border-border px-3 py-2 text-xs text-muted-foreground font-mono break-all">
              Код ошибки (digest): {error.digest}
            </div>
          )}
          <div className="flex gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 cursor-pointer"
            >
              Попробовать снова
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-muted/50 cursor-pointer"
            >
              Перезагрузить
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
