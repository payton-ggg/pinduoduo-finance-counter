"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Database,
  Cloud,
  KeyRound,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";

export function CreateWorkspaceClient() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [databaseUrl, setDatabaseUrl] = useState("");
  const [testingDb, setTestingDb] = useState(false);
  const [dbStatus, setDbStatus] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  const [cloudinaryCloudName, setCloudinaryCloudName] = useState("");
  const [cloudinaryApiKey, setCloudinaryApiKey] = useState("");
  const [cloudinaryApiSecret, setCloudinaryApiSecret] = useState("");
  const [showCloudSecret, setShowCloudSecret] = useState(false);
  const [testingCloud, setTestingCloud] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTestDb = async () => {
    setTestingDb(true);
    setDbStatus(null);
    setError(null);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "testDb", databaseUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка подключения к БД");
      setDbStatus({ ok: true, msg: data.message || "БД доступна!" });
    } catch (err) {
      setDbStatus({
        ok: false,
        msg: err instanceof Error ? err.message : "Не удалось подключиться к БД",
      });
    } finally {
      setTestingDb(false);
    }
  };

  const handleTestCloudinary = async () => {
    setTestingCloud(true);
    setCloudStatus(null);
    setError(null);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "testCloudinary",
          cloudinaryCloudName,
          cloudinaryApiKey,
          cloudinaryApiSecret,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка Cloudinary");
      setCloudStatus({
        ok: true,
        msg: data.message || "Cloudinary подключён!",
      });
    } catch (err) {
      setCloudStatus({
        ok: false,
        msg:
          err instanceof Error
            ? err.message
            : "Не удалось проверить ключи Cloudinary",
      });
    } finally {
      setTestingCloud(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name,
          password,
          databaseUrl,
          cloudinaryCloudName,
          cloudinaryApiKey,
          cloudinaryApiSecret,
          geminiApiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Не удалось создать пространство");
      }

      localStorage.setItem("site_auth", "true");
      localStorage.setItem("site_role", "admin");
      localStorage.setItem("site_custom_workspace", "true");
      localStorage.setItem("site_workspace_name", data.workspace?.name || name);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ошибка при создании пространства",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top nav */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[13px] text-[var(--muted-fg)] hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-4" />
            Назад ко входу
          </Link>
          <span className="text-[12px] text-[var(--subtle-fg)]">
            China <span className="text-[var(--primary)] font-medium">Manager</span>
          </span>
        </div>

        {/* Title */}
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-2">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-[10px] bg-[var(--primary)]/15 border border-[var(--primary)]/30 flex items-center justify-center text-[var(--primary)]">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">
                Создать своё пространство
              </h1>
              <p className="text-[13px] text-[var(--muted-fg)]">
                Подключите свою базу данных, Cloudinary для фото и задайте пароль
                — таблицы создадутся автоматически
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step 1: Name & Password */}
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="size-6 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-[12px] font-semibold flex items-center justify-center">
                1
              </span>
              <KeyRound className="size-4 text-[var(--primary)]" />
              <h2 className="text-[15px] font-semibold text-foreground">
                Название пространства и пароль сайта
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                  Название пространства (логин) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Например: myshop"
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-2.5 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                />
                <p className="text-[11px] text-[var(--subtle-fg)]">
                  Будет использоваться вместе с паролем на экране входа
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--muted-fg)]">
                  Пароль для входа *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Минимум 3 символа"
                    className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] pl-3.5 pr-10 py-2.5 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--subtle-fg)] hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--subtle-fg)]">
                  Единый пароль владельца (без разделения админ/гость)
                </p>
              </div>
            </div>
          </div>

          {/* Step 2: PostgreSQL Database */}
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="size-6 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-[12px] font-semibold flex items-center justify-center">
                  2
                </span>
                <Database className="size-4 text-[var(--primary)]" />
                <h2 className="text-[15px] font-semibold text-foreground">
                  База данных PostgreSQL (Neon / Supabase)
                </h2>
              </div>
              <a
                href="https://console.neon.tech/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[var(--primary)] hover:underline"
              >
                Создать бесплатно в Neon
                <ExternalLink className="size-3" />
              </a>
            </div>

            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)]/70 p-3.5 text-[12px] text-[var(--muted-fg)] space-y-1">
              <p className="font-medium text-foreground">Как получить URL базы:</p>
              <ol className="list-decimal list-inside space-y-0.5 text-[11px]">
                <li>
                  Зайдите на <b>neon.tech</b> и создайте бесплатный проект PostgreSQL.
                </li>
                <li>
                  Нажмите <b>Connect</b> и скопируйте строку подключения{" "}
                  <code className="text-foreground">postgresql://...</code>.
                </li>
                <li>
                  Таблицы и стартовая папка «Основная» создадутся автоматически при
                  создании пространства.
                </li>
              </ol>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={databaseUrl}
                onChange={(e) => {
                  setDatabaseUrl(e.target.value);
                  setDbStatus(null);
                }}
                placeholder="postgresql://user:password@host/neondb?sslmode=require"
                className="flex-1 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-2.5 text-[13px] font-mono-num text-foreground outline-none focus:border-[var(--primary)]"
              />
              <button
                type="button"
                onClick={handleTestDb}
                disabled={testingDb || !databaseUrl.trim()}
                className="px-4 py-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[12px] font-medium text-foreground disabled:opacity-50 cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
              >
                {testingDb && <Loader2 className="size-3.5 animate-spin" />}
                Проверить БД
              </button>
            </div>

            {dbStatus && (
              <div
                className={`flex items-center gap-2 text-[12px] rounded-[8px] px-3 py-2 border ${
                  dbStatus.ok
                    ? "text-[var(--success)] bg-[var(--success)]/10 border-[var(--success)]/25"
                    : "text-destructive bg-destructive/10 border-destructive/25"
                }`}
              >
                {dbStatus.ok ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span>{dbStatus.msg}</span>
              </div>
            )}
          </div>

          {/* Step 3: Cloudinary */}
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="size-6 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-[12px] font-semibold flex items-center justify-center">
                  3
                </span>
                <Cloud className="size-4 text-[var(--primary)]" />
                <h2 className="text-[15px] font-semibold text-foreground">
                  Хранилище фото Cloudinary
                </h2>
              </div>
              <a
                href="https://cloudinary.com/users/register_free"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[var(--primary)] hover:underline"
              >
                Регистрация в Cloudinary
                <ExternalLink className="size-3" />
              </a>
            </div>

            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)]/70 p-3.5 text-[12px] text-[var(--muted-fg)] space-y-1">
              <p className="font-medium text-foreground">Где взять ключи:</p>
              <ol className="list-decimal list-inside space-y-0.5 text-[11px]">
                <li>
                  Войдите в Cloudinary → раздел <b>Programmable Media → Dashboard</b>{" "}
                  (или <b>Settings → API Keys</b>).
                </li>
                <li>
                  Скопируйте <b>Cloud Name</b>, <b>API Key</b> и <b>API Secret</b>.
                </li>
              </ol>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--muted-fg)]">
                  Cloud Name *
                </label>
                <input
                  type="text"
                  required
                  value={cloudinaryCloudName}
                  onChange={(e) => {
                    setCloudinaryCloudName(e.target.value);
                    setCloudStatus(null);
                  }}
                  placeholder="dxyz1234"
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--muted-fg)]">
                  API Key *
                </label>
                <input
                  type="text"
                  required
                  value={cloudinaryApiKey}
                  onChange={(e) => {
                    setCloudinaryApiKey(e.target.value);
                    setCloudStatus(null);
                  }}
                  placeholder="123456789012345"
                  className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--muted-fg)]">
                  API Secret *
                </label>
                <div className="relative">
                  <input
                    type={showCloudSecret ? "text" : "password"}
                    required
                    value={cloudinaryApiSecret}
                    onChange={(e) => {
                      setCloudinaryApiSecret(e.target.value);
                      setCloudStatus(null);
                    }}
                    placeholder="••••••••"
                    className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] pl-3 pr-9 py-2 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCloudSecret((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--subtle-fg)] hover:text-foreground cursor-pointer"
                  >
                    {showCloudSecret ? (
                      <EyeOff className="size-3.5" />
                    ) : (
                      <Eye className="size-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleTestCloudinary}
                disabled={
                  testingCloud ||
                  !cloudinaryCloudName.trim() ||
                  !cloudinaryApiKey.trim() ||
                  !cloudinaryApiSecret.trim()
                }
                className="px-4 py-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[12px] font-medium text-foreground disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {testingCloud && <Loader2 className="size-3.5 animate-spin" />}
                Проверить Cloudinary
              </button>

              {cloudStatus && (
                <div
                  className={`flex items-center gap-1.5 text-[12px] ${
                    cloudStatus.ok
                      ? "text-[var(--success)]"
                      : "text-destructive"
                  }`}
                >
                  {cloudStatus.ok ? (
                    <CheckCircle2 className="size-4 shrink-0" />
                  ) : (
                    <AlertCircle className="size-4 shrink-0" />
                  )}
                  <span>{cloudStatus.msg}</span>
                </div>
              )}
            </div>
          </div>

          {/* Step 4: Optional AI Key */}
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="size-6 rounded-full bg-[var(--surface-3)] text-[var(--muted-fg)] text-[12px] font-semibold flex items-center justify-center">
                  4
                </span>
                <Sparkles className="size-4 text-[var(--primary)]" />
                <h2 className="text-[15px] font-semibold text-foreground">
                  Google Gemini API (опционально)
                </h2>
              </div>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[var(--primary)] hover:underline"
              >
                Получить ключ в AI Studio
                <ExternalLink className="size-3" />
              </a>
            </div>
            <p className="text-[12px] text-[var(--muted-fg)]">
              Нужен только для авто-распознавания скриншотов в AI-импорте. Можно
              пропустить и добавить позже в настройках внутри пространства.
            </p>
            <div className="relative">
              <input
                type={showGeminiKey ? "text" : "password"}
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="AIzaSy… (необязательно)"
                className="w-full rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] pl-3.5 pr-10 py-2.5 text-[13px] text-foreground outline-none focus:border-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowGeminiKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--subtle-fg)] hover:text-foreground cursor-pointer"
              >
                {showGeminiKey ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 text-[13px] text-destructive bg-destructive/10 border border-destructive/25 rounded-[12px] px-4 py-3">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full py-3.5 rounded-[12px] bg-[var(--primary)] hover:opacity-90 text-white text-[14px] font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[var(--primary)]/20"
          >
            {creating ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Проверяем ключи, создаём таблицы и входим…
              </>
            ) : (
              "Создать пространство и войти"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
