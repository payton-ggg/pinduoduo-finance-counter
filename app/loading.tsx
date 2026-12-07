import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <div className="space-y-5 max-w-[1320px] mx-auto">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-8 w-44 rounded-lg bg-[var(--surface-2)]" />
            <div className="flex items-center gap-3">
              <div className="h-4 w-28 rounded bg-[var(--surface)]" />
              <div className="h-4 w-16 rounded bg-[var(--surface)]" />
              <div className="h-4 w-16 rounded bg-[var(--surface)]" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="h-9 w-24 rounded-[9px] bg-[var(--surface-2)]" />
            <div className="h-9 w-40 rounded-[9px] bg-[var(--surface-2)]" />
            <div className="h-9 w-36 rounded-[9px] bg-[var(--primary)]/20" />
          </div>
        </header>

        {/* 3 KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[112px] rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-24 rounded bg-[var(--surface-2)]" />
                <div className="size-7 rounded-lg bg-[var(--surface-2)]" />
              </div>
              <div className="h-7 w-32 rounded bg-[var(--surface-2)]" />
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="h-9 w-48 rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)]" />
            <div className="h-9 w-32 rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)]" />
            <div className="h-9 w-32 rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)]" />
          </div>
          <div className="h-9 w-20 rounded-[9px] bg-[var(--surface)] border border-[var(--border-subtle)]" />
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] w-full bg-[var(--surface-2)]" />
              <div className="p-3.5 space-y-3">
                <div className="h-4 w-3/4 rounded bg-[var(--surface-2)]" />
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-8 rounded-lg bg-[var(--surface-2)]/70" />
                  <div className="h-8 rounded-lg bg-[var(--surface-2)]/70" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShellSkeleton>
  );
}
