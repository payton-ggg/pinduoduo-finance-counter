"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, Eye, EyeOff, ShieldCheck, Layers, PlusCircle } from "lucide-react";

interface LoginScreenProps {
  onSuccess: () => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [workspace, setWorkspace] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [shaking, setShaking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace: workspace.trim() || undefined,
          password,
        }),
      });

      const data = await res.json();

      if (data.ok) {
        localStorage.setItem("site_auth", "true");
        localStorage.setItem("site_role", data.role || "admin");
        if (data.isCustomWorkspace) {
          localStorage.setItem("site_custom_workspace", "true");
          localStorage.setItem(
            "site_workspace_name",
            data.workspaceName || workspace.trim(),
          );
        } else {
          localStorage.removeItem("site_custom_workspace");
          localStorage.removeItem("site_workspace_name");
        }
        onSuccess();
      } else {
        setError(data.error || "Неверный пароль");
        setShaking(true);
        setTimeout(() => setShaking(false), 600);
        setPassword("");
      }
    } catch {
      setError("Ошибка соединения. Попробуйте снова.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-app)] p-4 overflow-y-auto">
      <div
        className={`relative w-full max-w-md ${shaking ? "login-shake" : ""}`}
      >
        {/* Card */}
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface)] p-8 sm:p-10 space-y-7 shadow-2xl">
          {/* Header */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-[12px] bg-[var(--primary)]/15 border border-[var(--primary)]/30">
              <ShieldCheck className="w-7 h-7 text-[var(--primary)]" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-foreground tracking-tight">
                China <span className="text-[var(--primary)]">Manager</span>
              </h1>
              <p className="text-sm text-[var(--muted-fg)] mt-1">
                Войдите в своё или основное пространство
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Пространство
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Layers className="w-4 h-4 text-muted-foreground" />
                </div>
                <input
                  type="text"
                  value={workspace}
                  onChange={(e) => {
                    setWorkspace(e.target.value);
                    setError("");
                  }}
                  placeholder="Оставьте пустым для основного"
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-foreground/5 border border-border focus:border-primary/50 text-sm font-medium transition-all outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Пароль
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="w-4 h-4 text-muted-foreground" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  placeholder="••••••••"
                  autoFocus
                  className={`w-full pl-11 pr-12 py-3.5 rounded-xl bg-foreground/5 border text-sm font-medium transition-all outline-none focus:ring-2 focus:ring-primary/40 ${
                    error
                      ? "border-destructive/50 bg-destructive/5"
                      : "border-border focus:border-primary/50"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Error message */}
              <div
                className={`overflow-hidden transition-all duration-300 ${
                  error ? "max-h-12 opacity-100" : "max-h-0 opacity-0"
                }`}
              >
                <p className="text-xs font-semibold text-destructive pt-1">
                  {error}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !password.trim()}
              className="w-full py-3.5 rounded-xl font-black text-sm bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Проверяем...
                </>
              ) : (
                "Войти"
              )}
            </button>
          </form>

          {/* Bottom Create Workspace CTA */}
          <div className="pt-4 border-t border-[var(--border-subtle)] text-center space-y-2">
            <p className="text-xs text-[var(--subtle-fg)]">
              Нужна своя база данных и хранилище фото?
            </p>
            <Link
              href="/create-workspace"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] hover:border-[var(--primary)]/50 text-xs font-semibold text-foreground transition-colors"
            >
              <PlusCircle className="w-4 h-4 text-[var(--primary)]" />
              Создать своё пространство
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
