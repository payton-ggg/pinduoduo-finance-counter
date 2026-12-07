import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <div className="max-w-7xl mx-auto space-y-8 pb-20">
        {/* Header */}
        <div className="flex flex-col gap-4 mt-4">
          <div className="h-4 w-28 rounded bg-[var(--surface-2)]" />
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-xl bg-[var(--surface-2)] shrink-0" />
            <div className="space-y-2">
              <div className="h-7 w-64 rounded-lg bg-[var(--surface-2)]" />
              <div className="h-4 w-44 rounded bg-[var(--surface)]" />
            </div>
          </div>
        </div>

        {/* Winner Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col justify-between"
            >
              <div className="flex items-center gap-2">
                <div className="size-9 rounded-xl bg-[var(--surface-2)]" />
                <div className="h-4 w-32 rounded bg-[var(--surface-2)]" />
              </div>
              <div className="h-6 w-24 rounded bg-[var(--surface-2)]" />
            </div>
          ))}
        </div>

        {/* Comparison Table */}
        <div className="border border-[var(--border-subtle)] rounded-2xl bg-[var(--surface)] p-4 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-[var(--surface-2)]/60" />
          ))}
        </div>
      </div>
    </AppShellSkeleton>
  );
}
