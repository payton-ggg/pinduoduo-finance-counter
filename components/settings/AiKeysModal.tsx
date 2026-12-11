"use client";

import { useEffect, useState } from "react";
import {
  KeyRound,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ChevronDown,
  Trash2,
  Sparkles,
} from "lucide-react";

interface KeyStatus {
  configured: boolean;
  masked: string;
  source: "db" | "env" | "none";
}

interface AiKeysResponse {
  gemini: KeyStatus;
  ioNet: KeyStatus;
  openai: KeyStatus;
  openrouter: KeyStatus;
}

interface AiKeysModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function SourceBadge({ status }: { status?: KeyStatus }) {
  if (!status || !status.configured) {
    return (
      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-3)] text-[var(--subtle-fg)]">
        Не задан
      </span>
    );
  }
  return (
    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--success)]/15 text-[var(--success)]">
      {status.source === "db" ? "В приложении" : "Из .env"} · {status.masked}
    </span>
  );
}

export function AiKeysModal({ isOpen, onClose }: AiKeysModalProps) {
  const [status, setStatus] = useState<AiKeysResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const [geminiKey, setGeminiKey] = useState("");
  const [ioNetKey, setIoNetKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [openrouterKey, setOpenrouterKey] = useState("");

  const [showGemini, setShowGemini] = useState(false);
  const [showFallbacks, setShowFallbacks] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/ai");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Не удалось загрузить настройки");
      }
      setStatus(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ошибка загрузки настроек AI",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSuccessMsg(null);
    setGeminiKey("");
    setIoNetKey("");
    setOpenaiKey("");
    setOpenrouterKey("");
    loadStatus();
  }, [isOpen]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload: Record<string, string> = {};
      if (geminiKey.trim()) payload.geminiApiKey = geminiKey.trim();
      if (ioNetKey.trim()) payload.ioNetApiKey = ioNetKey.trim();
      if (openaiKey.trim()) payload.openaiApiKey = openaiKey.trim();
      if (openrouterKey.trim()) payload.openrouterApiKey = openrouterKey.trim();

      if (Object.keys(payload).length === 0) {
        setError("Введите хотя бы один новый ключ для сохранения.");
        setSaving(false);
        return;
      }

      const res = await fetch("/api/settings/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ошибка сохранения ключей");
      }

      setStatus(data);
      setGeminiKey("");
      setIoNetKey("");
      setOpenaiKey("");
      setOpenrouterKey("");
      setSuccessMsg("API-ключи сохранены в базе приложения.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async (
    field: "geminiApiKey" | "ioNetApiKey" | "openaiApiKey" | "openrouterApiKey",
  ) => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/settings/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка удаления ключа");
      setStatus(data);
      setSuccessMsg("Сохранённый ключ удалён.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка удаления");
    } finally {
      setSaving(false);
    }
  };

  const handleTestGemini = async () => {
    setTesting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/settings/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          geminiApiKey: geminiKey.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Проверка ключа не прошла");
      }
      setSuccessMsg(data.message || "Ключ Google Gemini работает.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось проверить ключ",
      );
    } finally {
      setTesting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => !saving && !testing && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-[8px] bg-[var(--primary)]/15 flex items-center justify-center text-[var(--primary)]">
              <KeyRound className="size-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Настройки AI и API-ключи
              </h2>
              <p className="text-[11px] text-[var(--subtle-fg)]">
                Ключи сохраняются в базе данных приложения, .env не нужен
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !saving && !testing && onClose()}
            className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-[13px] text-[var(--muted-fg)]">
              <Loader2 className="size-4 animate-spin text-[var(--primary)]" />
              Загружаем статус ключей…
            </div>
          ) : (
            <>
              {/* Primary: Google Gemini */}
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-[var(--primary)]" />
                    <span className="text-[13px] font-semibold text-foreground">
                      Google Gemini API
                    </span>
                  </div>
                  <SourceBadge status={status?.gemini} />
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showGemini ? "text" : "password"}
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder={
                        status?.gemini.configured
                          ? "Введите новый ключ для замены…"
                          : "AIzaSy…"
                      }
                      className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] pl-3 pr-9 py-2 text-[13px] text-foreground placeholder:text-[var(--subtle-fg)] outline-none focus:border-[var(--primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGemini((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--subtle-fg)] hover:text-foreground cursor-pointer"
                      title={showGemini ? "Скрыть" : "Показать"}
                    >
                      {showGemini ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleTestGemini}
                    disabled={testing || (!geminiKey.trim() && !status?.gemini.configured)}
                    className="px-3 py-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:bg-[var(--surface-3)] text-[12px] font-medium text-foreground disabled:opacity-50 cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    {testing && <Loader2 className="size-3 animate-spin" />}
                    Проверить
                  </button>

                  {status?.gemini.source === "db" && (
                    <button
                      type="button"
                      onClick={() => handleClearKey("geminiApiKey")}
                      disabled={saving}
                      title="Удалить сохранённый ключ"
                      className="p-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:bg-destructive/15 text-[var(--muted-fg)] hover:text-destructive cursor-pointer shrink-0"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-[var(--subtle-fg)]">
                  <span>Используется для распознавания скриншотов, фото и веса</span>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline"
                  >
                    Получить ключ
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>

              {/* Optional Fallbacks */}
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-2)]/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowFallbacks((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-[12px] font-medium text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
                >
                  <span>Резервные провайдеры (IO.net, OpenAI, OpenRouter)</span>
                  <ChevronDown
                    className={`size-4 transition-transform ${showFallbacks ? "rotate-180" : ""}`}
                  />
                </button>

                {showFallbacks && (
                  <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[var(--border-subtle)]">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-[var(--muted-fg)]">
                          IO.net API Key
                        </label>
                        <SourceBadge status={status?.ioNet} />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={ioNetKey}
                          onChange={(e) => setIoNetKey(e.target.value)}
                          placeholder="Введите ключ IO.net…"
                          className="flex-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-[12px] text-foreground outline-none focus:border-[var(--primary)]"
                        />
                        {status?.ioNet.source === "db" && (
                          <button
                            type="button"
                            onClick={() => handleClearKey("ioNetApiKey")}
                            className="p-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-[var(--muted-fg)]">
                          OpenAI API Key
                        </label>
                        <SourceBadge status={status?.openai} />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={openaiKey}
                          onChange={(e) => setOpenaiKey(e.target.value)}
                          placeholder="sk-…"
                          className="flex-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-[12px] text-foreground outline-none focus:border-[var(--primary)]"
                        />
                        {status?.openai.source === "db" && (
                          <button
                            type="button"
                            onClick={() => handleClearKey("openaiApiKey")}
                            className="p-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-[var(--muted-fg)]">
                          OpenRouter API Key
                        </label>
                        <SourceBadge status={status?.openrouter} />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={openrouterKey}
                          onChange={(e) => setOpenrouterKey(e.target.value)}
                          placeholder="sk-or-…"
                          className="flex-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-[12px] text-foreground outline-none focus:border-[var(--primary)]"
                        />
                        {status?.openrouter.source === "db" && (
                          <button
                            type="button"
                            onClick={() => handleClearKey("openrouterApiKey")}
                            className="p-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {error && (
            <div className="flex items-start gap-2 text-[12px] text-destructive bg-destructive/10 border border-destructive/25 rounded-[8px] px-3 py-2.5">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 text-[12px] text-[var(--success)] bg-[var(--success)]/10 border border-[var(--success)]/25 rounded-[8px] px-3 py-2.5">
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || testing}
              className="px-4 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[13px] font-medium text-foreground cursor-pointer"
            >
              Закрыть
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="px-4 py-2 rounded-[9px] bg-[var(--primary)] hover:opacity-90 text-[13px] font-medium text-white disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              Сохранить ключи
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
