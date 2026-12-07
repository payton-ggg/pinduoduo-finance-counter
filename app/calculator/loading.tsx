import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header Card */}
        <div className="flex items-center justify-between gap-4 p-4 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="h-10 sm:h-11 w-24 rounded-xl bg-[var(--surface-2)]" />
            <div className="space-y-1.5">
              <div className="h-7 w-48 rounded-lg bg-[var(--surface-2)]" />
              <div className="h-3 w-28 rounded bg-[var(--surface)]" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="size-10 sm:size-11 rounded-xl bg-[var(--surface-2)]" />
            <div className="size-10 sm:size-11 rounded-xl bg-[var(--surface-2)]" />
          </div>
        </div>

        {/* Rate Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-20 rounded bg-[var(--surface-2)]" />
                <div className="size-9 rounded-xl bg-[var(--surface-2)]" />
              </div>
              <div className="h-7 w-24 rounded bg-[var(--surface-2)]" />
            </div>
          ))}
        </div>

        {/* Converter Card */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-5">
          <div className="h-16 rounded-xl bg-[var(--surface-2)]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-24 rounded-xl bg-[var(--surface-2)]/70" />
            <div className="h-24 rounded-xl bg-[var(--surface-2)]/70" />
          </div>
        </div>
      </div>
    </AppShellSkeleton>
  );
}
