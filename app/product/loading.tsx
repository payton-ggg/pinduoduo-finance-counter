import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <div className="max-w-5xl mx-auto py-2 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-[9px] bg-[var(--surface-2)]" />
            <div className="h-7 w-48 rounded-lg bg-[var(--surface-2)]" />
          </div>
          <div className="h-9 w-32 rounded-[9px] bg-[var(--primary)]/20" />
        </div>

        {/* Basic Info Card */}
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="h-5 w-40 rounded bg-[var(--surface-2)]" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-10 rounded-[9px] bg-[var(--surface-2)]" />
            <div className="h-10 rounded-[9px] bg-[var(--surface-2)]" />
          </div>
          <div className="h-32 rounded-xl bg-[var(--surface-2)]/70" />
        </div>

        {/* Variants Card */}
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-36 rounded bg-[var(--surface-2)]" />
            <div className="h-8 w-32 rounded-[9px] bg-[var(--surface-2)]" />
          </div>
          <div className="h-44 rounded-xl bg-[var(--surface-2)]/70" />
        </div>
      </div>
    </AppShellSkeleton>
  );
}
