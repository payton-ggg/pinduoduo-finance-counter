import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

export function OlxContentSkeleton() {
  return (
    <div className="flex flex-col h-full p-3 sm:p-4 overflow-hidden gap-3 animate-pulse">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-[var(--surface-2)]" />
          <div className="space-y-1.5">
            <div className="h-6 w-44 rounded-lg bg-[var(--surface-2)]" />
            <div className="h-3 w-56 rounded bg-[var(--surface)]" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="size-10 rounded-xl bg-[var(--surface-2)]" />
          <div className="size-10 rounded-xl bg-[var(--surface-2)]" />
        </div>
      </div>

      {/* Account Selector Bar */}
      <div className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 flex items-center gap-2">
        <div className="h-7 w-28 rounded-lg bg-[var(--surface-2)]" />
        <div className="h-7 w-28 rounded-lg bg-[var(--surface-2)]" />
      </div>

      {/* Split Chat Area */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3 space-y-2.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-[var(--surface-2)]/70" />
          ))}
        </div>
        <div className="hidden lg:flex lg:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex-col justify-between">
          <div className="h-12 rounded-xl bg-[var(--surface-2)]/70" />
          <div className="h-12 rounded-xl bg-[var(--surface-2)]/70" />
        </div>
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <AppShellSkeleton panelClassName="!p-0 overflow-hidden h-[calc(100vh-56px)] lg:h-[calc(100vh-16px)] flex flex-col">
      <OlxContentSkeleton />
    </AppShellSkeleton>
  );
}
