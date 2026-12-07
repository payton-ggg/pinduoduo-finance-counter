import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <div className="space-y-5 max-w-[1320px] mx-auto">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-[7px] bg-[var(--surface-2)]" />
          <div className="h-4 w-16 rounded bg-[var(--surface)]" />
          <div className="h-4 w-24 rounded bg-[var(--surface)]" />
          <div className="h-4 w-36 rounded bg-[var(--surface-2)]" />
        </div>

        {/* Title & Action Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="h-8 w-64 sm:w-80 rounded-lg bg-[var(--surface-2)]" />
            <div className="flex items-center gap-2.5">
              <div className="h-5 w-24 rounded-full bg-[var(--surface-2)]" />
              <div className="h-4 w-32 rounded bg-[var(--surface)]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="h-9 w-32 rounded-[9px] bg-[var(--surface-2)]" />
            <div className="h-9 w-32 rounded-[9px] bg-[var(--surface-2)]" />
            <div className="h-9 w-28 rounded-[9px] bg-[var(--primary)]/20" />
          </div>
        </div>

        {/* Hero Grid: Image Gallery + Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <div className="aspect-square w-full rounded-xl bg-[var(--surface-2)]" />
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="size-14 rounded-lg bg-[var(--surface-2)]" />
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 gap-3.5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2"
                >
                  <div className="h-3.5 w-24 rounded bg-[var(--surface-2)]" />
                  <div className="h-6 w-28 rounded bg-[var(--surface-2)]" />
                </div>
              ))}
            </div>
            <div className="h-44 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
              <div className="h-4 w-36 rounded bg-[var(--surface-2)]" />
              <div className="h-28 rounded-xl bg-[var(--surface-2)]/60" />
            </div>
          </div>
        </div>

        {/* Variants Section */}
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
          <div className="h-5 w-40 rounded bg-[var(--surface-2)]" />
          <div className="h-36 rounded-xl bg-[var(--surface-2)]/60" />
        </div>
      </div>
    </AppShellSkeleton>
  );
}
