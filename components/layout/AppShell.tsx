"use client";

import { useState } from "react";
import { Menu, Package, Search, X } from "lucide-react";
import { Sidebar, type SidebarProps } from "./Sidebar";
import { CommandSearchModal } from "./CommandSearchModal";

interface AppShellProps extends SidebarProps {
  children: React.ReactNode;
  searchProducts?: {
    id: string;
    name: string;
    images?: string[];
    folderId?: string | null;
    folder?: { id: string; name: string } | null;
    archive?: number | null;
  }[];
  panelClassName?: string;
}

export function AppShell({
  children,
  searchProducts,
  panelClassName = "",
  ...sidebarProps
}: AppShellProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-foreground flex flex-col lg:flex-row lg:p-2">
      {/* Mobile Top Bar */}
      <div className="lg:hidden flex items-center justify-between px-3 py-2.5 bg-[var(--bg-app)] border-b border-[var(--border-subtle)] sticky top-0 z-30">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="p-2 rounded-[8px] bg-[var(--surface)] border border-[var(--border-subtle)] text-foreground cursor-pointer"
          aria-label="Открыть меню"
        >
          <Menu className="size-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="bg-[var(--primary)] p-1 rounded-[6px] text-[var(--primary-foreground)]">
            <Package className="size-3.5" />
          </div>
          <span className="text-[14px] font-semibold">China Manager</span>
        </div>

        <button
          type="button"
          onClick={() => setCommandSearchOpen(true)}
          className="p-2 rounded-[8px] bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--muted-fg)] cursor-pointer"
          aria-label="Поиск"
        >
          <Search className="size-4" />
        </button>
      </div>

      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block sticky top-2 h-[calc(100vh-16px)] shrink-0">
        <Sidebar
          {...sidebarProps}
          onOpenCommandSearch={() => setCommandSearchOpen(true)}
        />
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-xs flex"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="h-full bg-[var(--bg-app)] border-r border-[var(--border-subtle)] relative flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute top-3.5 right-3 p-1.5 rounded-[7px] text-[var(--muted-fg)] hover:text-foreground hover:bg-[var(--surface)] z-10 cursor-pointer"
            >
              <X className="size-4" />
            </button>
            <Sidebar
              {...sidebarProps}
              onCloseMobile={() => setMobileDrawerOpen(false)}
              onOpenCommandSearch={() => {
                setMobileDrawerOpen(false);
                setCommandSearchOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Main Content Panel */}
      <main
        className={`flex-1 min-w-0 bg-[var(--panel)] lg:border lg:border-[var(--border-subtle)] lg:rounded-[16px] px-4 sm:px-6 lg:px-8 pt-5 pb-9 ${panelClassName}`}
      >
        {children}
      </main>

      <CommandSearchModal
        isOpen={commandSearchOpen}
        onClose={() => setCommandSearchOpen(false)}
        products={searchProducts}
      />
    </div>
  );
}
