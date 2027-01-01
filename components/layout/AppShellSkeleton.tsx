import React from "react";

interface AppShellSkeletonProps {
  children: React.ReactNode;
  panelClassName?: string;
}

/**
 * Shared layout skeleton mirroring AppShell (mobile bar, desktop sidebar, and main panel).
 */
export function AppShellSkeleton({
  children,
  panelClassName = "",
}: AppShellSkeletonProps) {
  return (
    <div className="min-h-screen bg-(--bg-app) text-foreground flex flex-col lg:flex-row lg:p-2 animate-pulse">
      {/* Mobile Top Bar */}
      <div className="lg:hidden flex items-center justify-between px-3 py-2.5 bg-(--bg-app) border-b border-(--border-subtle) sticky top-0 z-30">
        <div className="size-8 rounded-[8px] bg-(--surface-2)" />
        <div className="flex items-center gap-2">
          <div className="size-6 rounded-[6px] bg-(--surface-2)" />
          <div className="h-4 w-28 rounded bg-(--surface-2)" />
        </div>
        <div className="size-8 rounded-[8px] bg-(--surface-2)" />
      </div>

      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden lg:flex flex-col w-62 shrink-0 h-[calc(100vh-16px)] px-4 pt-4.5 pb-4 gap-5 select-none">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-1.5">
          <div className="size-7 rounded-[7px] bg-(--surface-2) shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-24 rounded bg-(--surface-2)" />
            <div className="h-2.5 w-16 rounded bg-(--surface)" />
          </div>
        </div>

        {/* Search input */}
        <div className="h-8.5 w-full rounded-[9px] bg-(--surface-2)" />

        {/* Nav items */}
        <div className="space-y-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-8 w-full rounded-[8px] bg-(--surface)"
            />
          ))}
        </div>

        {/* Folders section */}
        <div className="space-y-2 pt-2">
          <div className="h-3 w-16 rounded bg-(--surface) mx-1.5" />
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-7 w-full rounded-[8px] bg-(--surface)"
            />
          ))}
        </div>

        {/* Footer profile */}
        <div className="mt-auto flex items-center gap-2.5 px-1.5 pt-2">
          <div className="size-7.5 rounded-full bg-(--surface-2) shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3 w-20 rounded bg-(--surface-2)" />
            <div className="h-2.5 w-24 rounded bg-(--surface)" />
          </div>
        </div>
      </aside>

      {/* Main Content Panel */}
      <main
        className={`flex-1 min-w-0 bg-(--panel) lg:border lg:border-(--border-subtle) lg:rounded-2xl px-4 sm:px-6 lg:px-8 pt-5 pb-9 ${panelClassName}`}
      >
        {children}
      </main>
    </div>
  );
}
