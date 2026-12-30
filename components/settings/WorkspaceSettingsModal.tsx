"use client";

import { useEffect, useState } from "react";
import {
  Sliders,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";

interface WorkspaceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (newName: string) => void;
}

export function WorkspaceSettingsModal({
  isOpen,
  onClose,
  onSaved,
}: WorkspaceSettingsModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState("");
  const [cloudinaryApiKey, setCloudinaryApiKey] = useState("");
  const [cloudinaryApiSecret, setCloudinaryApiSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    setPassword("");
    setCloudinaryApiSecret("");

    fetch("/api/workspaces/settings")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Ошибка загрузки настроек");
        setName(data.name || "");
        setDatabaseUrl(data.databaseUrl || "");
        setCloudinaryCloudName(data.cloudinaryCloudName || "");
        setCloudinaryApiKey(data.cloudinaryApiKey || "");
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Не удалось загрузить данные",
        );
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload: Record<string, string> = {
        name,
        databaseUrl,
        cloudinaryCloudName,
        cloudinaryApiKey,
      };
      if (password.trim()) payload.password = password.trim();
      if (cloudinaryApiSecret.trim()) {
        payload.cloudinaryApiSecret = cloudinaryApiSecret.trim();
      }

      const res = await fetch("/api/workspaces/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ошибка сохранения");
      }

      localStorage.setItem("site_workspace_name", data.name);
      onSaved?.(data.name);
      setPassword("");
      setCloudinaryApiSecret("");
      setSuccessMsg("Настройки пространства сохранены.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-[8px] bg-[var(--primary)]/15 flex items-center justify-center text-[var(--primary)]">
              <Sliders className="size-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Настройки пространства
              </h2>
              <p className="text-[11px] text-[var(--subtle-fg)]">
                Пароль сайта, база данных PostgreSQL и Cloudinary
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            className="p-1.5 rounded-[8px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface-2)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-3.5 text-[12px]">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-[13px] text-[var(--muted-fg)]">
              <Loader2 className="size-4 animate-spin text-[var(--primary)]" />
              Загружаем настройки…
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--muted-fg)]">
                    Название пространства
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--muted-fg)]">
                    Новый пароль (если нужно сменить)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Оставьте пустым"
                      className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] pl-3 pr-8 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--subtle-fg)] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[var(--muted-fg)]">
                  PostgreSQL Database URL
                </label>
                <input
                  type="text"
                  required
                  value={databaseUrl}
                  onChange={(e) => setDatabaseUrl(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 font-mono-num text-foreground outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--muted-fg)]">
                    Cloudinary Name
                  </label>
                  <input
                    type="text"
                    required
                    value={cloudinaryCloudName}
                    onChange={(e) => setCloudinaryCloudName(e.target.value)}
                    className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--muted-fg)]">
                    API Key
                  </label>
                  <input
                    type="text"
                    required
                    value={cloudinaryApiKey}
                    onChange={(e) => setCloudinaryApiKey(e.target.value)}
                    className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--muted-fg)]">
                    Новый API Secret
                  </label>
                  <div className="relative">
                    <input
                      type={showSecret ? "text" : "password"}
                      value={cloudinaryApiSecret}
                      onChange={(e) => setCloudinaryApiSecret(e.target.value)}
                      placeholder="••••"
                      className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] pl-2.5 pr-7 py-2 text-foreground outline-none focus:border-[var(--primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--subtle-fg)] cursor-pointer"
                    >
                      {showSecret ? (
                        <EyeOff className="size-3" />
                      ) : (
                        <Eye className="size-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="flex items-start gap-2 text-destructive bg-destructive/10 border border-destructive/25 rounded-[8px] px-3 py-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 text-[var(--success)] bg-[var(--success)]/10 border border-[var(--success)]/25 rounded-[8px] px-3 py-2">
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[13px] font-medium text-foreground cursor-pointer"
            >
              Закрыть
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="px-4 py-2 rounded-[9px] bg-[var(--primary)] hover:opacity-90 text-white text-[13px] font-medium disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              Сохранить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
