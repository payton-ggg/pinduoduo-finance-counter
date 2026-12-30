"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Package,
  MessageSquare,
  Calculator,
  Archive,
  Search,
  Plus,
  Users,
  User,
  ChevronDown,
  LogOut,
  MoreHorizontal,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Check,
  X,
  GripVertical,
  Coins,
  RefreshCw,
  KeyRound,
  Sparkles,
  Sliders,
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ThemeDots } from "@/components/ui/mode-toggle";
import { AiKeysModal } from "@/components/settings/AiKeysModal";
import { WorkspaceSettingsModal } from "@/components/settings/WorkspaceSettingsModal";
import { getFolderColor, pluralizeRu } from "@/lib/product-finance";
import { logout } from "@/lib/authClient";

export type SidebarFolder = {
  id: string;
  name: string;
  allowedForSecondPassword: boolean;
  isPersonal?: boolean;
  _count?: { products: number };
};

export type SidebarNavSection =
  | "overview"
  | "products"
  | "olx"
  | "ai-import"
  | "calculator"
  | "archive";

export interface SidebarProps {
  activeSection?: SidebarNavSection;
  onSelectSection?: (section: SidebarNavSection) => void;
  folders?: SidebarFolder[];
  onFoldersChange?: (folders: SidebarFolder[]) => void;
  folderCounts?: Record<string, number>;
  selectedFolderId?: string | null;
  onSelectFolder?: (folderId: string | null) => void;
  activeCount?: number;
  archiveCount?: number;
  olxUnreadCount?: number;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onOpenCommandSearch?: () => void;
  hideLockedFolders?: boolean;
  onToggleHideLockedFolders?: () => void;
  isAdmin?: boolean;
  onOpenPriceModal?: () => void;
  onCloseMobile?: () => void;
}

function SortableFolderRow({
  folder,
  index,
  count,
  isSelected,
  isAdmin,
  isCustomWorkspace,
  isEditing,
  editingName,
  setEditingName,
  onStartEdit,
  onCancelEdit,
  onSaveRename,
  onToggleGuest,
  onTogglePersonal,
  onDelete,
  onSelect,
}: {
  folder: SidebarFolder;
  index: number;
  count: number;
  isSelected: boolean;
  isAdmin: boolean;
  isCustomWorkspace: boolean;
  isEditing: boolean;
  editingName: string;
  setEditingName: (name: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveRename: () => void;
  onToggleGuest: () => void;
  onTogglePersonal: () => void;
  onDelete: () => void;
  onSelect: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: folder.id, disabled: !isAdmin || isEditing });

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const dotColor = getFolderColor(folder.id, index);

  if (isEditing) {
    return (
      <form
        ref={setNodeRef}
        style={style}
        onSubmit={(e) => {
          e.preventDefault();
          onSaveRename();
        }}
        className="flex items-center gap-1 px-2 py-1 rounded-[8px] bg-[var(--surface-2)] border border-[var(--primary)]/50"
      >
        <input
          autoFocus
          value={editingName}
          onChange={(e) => setEditingName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onCancelEdit();
          }}
          className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground outline-none"
        />
        <button
          type="submit"
          className="p-1 rounded hover:bg-[var(--surface-3)] text-[var(--success)] cursor-pointer"
        >
          <Check className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onCancelEdit}
          className="p-1 rounded hover:bg-[var(--surface-3)] text-[var(--muted-fg)] cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      </form>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative flex items-center gap-2 pl-2.5 pr-2 py-[7px] rounded-[8px] transition-colors ${
        isSelected
          ? "bg-[var(--surface-2)] text-foreground"
          : "text-[var(--muted-fg)] hover:bg-[var(--surface)] hover:text-foreground"
      }`}
    >
      {isAdmin && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="opacity-0 group-hover:opacity-60 hover:!opacity-100 -ml-1 cursor-grab active:cursor-grabbing text-[var(--subtle-fg)] shrink-0 transition-opacity"
          title="Перетащить"
        >
          <GripVertical className="size-3" />
        </button>
      )}
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
      >
        <span
          className="size-2 rounded-full shrink-0"
          style={{ backgroundColor: dotColor }}
        />
        <span className="flex-1 truncate text-[13px]">{folder.name}</span>
      </button>

      {folder.isPersonal && (
        <span
          title="Личная папка — цена продажи скрыта"
          className="text-[var(--primary)] shrink-0 lg:group-hover:hidden"
        >
          <User className="size-[13px]" />
        </span>
      )}

      {!isCustomWorkspace && folder.allowedForSecondPassword && (
        <span
          title="Видно гостю"
          className="text-[var(--subtle-fg)] shrink-0 lg:group-hover:hidden"
        >
          <Users className="size-[13px]" />
        </span>
      )}

      <span className="font-mono-num text-[12px] font-medium text-[var(--subtle-fg)] shrink-0 lg:group-hover:hidden">
        {count}
      </span>

      <div
        ref={menuRef}
        className="flex lg:hidden lg:group-hover:flex items-center gap-1 shrink-0"
      >
        {isAdmin && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            className="p-0.5 rounded hover:bg-[var(--surface-3)] text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
            title="Действия с папкой"
          >
            <MoreHorizontal className="size-3.5" />
          </button>
        )}
        <span className="font-mono-num text-[12px] font-medium text-[var(--subtle-fg)]">
          {count}
        </span>

        {menuOpen && (
          <div className="absolute right-1 top-full mt-1 z-50 w-48 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[12px]">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onStartEdit();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
            >
              <Pencil className="size-3.5 text-[var(--muted-fg)]" />
              Переименовать
            </button>
            {!isCustomWorkspace && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleGuest();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
              >
                {folder.allowedForSecondPassword ? (
                  <>
                    <EyeOff className="size-3.5 text-[var(--muted-fg)]" />
                    Скрыть от гостя
                  </>
                ) : (
                  <>
                    <Eye className="size-3.5 text-[var(--primary)]" />
                    Показывать гостю
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onTogglePersonal();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
            >
              <User className={`size-3.5 ${folder.isPersonal ? "text-[var(--primary)]" : "text-[var(--muted-fg)]"}`} />
              {folder.isPersonal ? "Обычная папка (с продажей)" : "Для себя (без продажи)"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onDelete();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-destructive/15 text-destructive text-left cursor-pointer"
            >
              <Trash2 className="size-3.5" />
              Удалить папку
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  activeSection: activeSectionProp,
  onSelectSection,
  folders: foldersProp,
  onFoldersChange,
  folderCounts,
  selectedFolderId = null,
  onSelectFolder,
  activeCount: activeCountProp,
  archiveCount: archiveCountProp,
  olxUnreadCount: olxUnreadProp,
  searchQuery,
  onSearchQueryChange,
  onOpenCommandSearch,
  hideLockedFolders: hideLockedProp,
  onToggleHideLockedFolders,
  isAdmin: isAdminProp,
  onOpenPriceModal,
  onCloseMobile,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [localFolders, setLocalFolders] = useState<SidebarFolder[]>([]);
  const [localActiveCount, setLocalActiveCount] = useState<number | null>(null);
  const [localArchiveCount, setLocalArchiveCount] = useState<number | null>(
    null,
  );
  const [localOlxUnread, setLocalOlxUnread] = useState<number>(0);
  const [localIsAdmin, setLocalIsAdmin] = useState<boolean>(true);
  const [localHideLocked, setLocalHideLocked] = useState<boolean>(false);

  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const brandMenuRef = useRef<HTMLDivElement>(null);

  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState("");
  const [aiKeysOpen, setAiKeysOpen] = useState(false);
  const [wsSettingsOpen, setWsSettingsOpen] = useState(false);
  const [isCustomWorkspace, setIsCustomWorkspace] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");

  const folders = foldersProp ?? localFolders;
  const isAdmin = isAdminProp ?? localIsAdmin;
  const hideLocked = hideLockedProp ?? localHideLocked;

  const activeSection: SidebarNavSection =
    activeSectionProp ??
    (pathname.startsWith("/olx")
      ? "olx"
      : pathname.startsWith("/ai-import")
        ? "ai-import"
        : pathname.startsWith("/calculator")
        ? "calculator"
        : pathname.startsWith("/product")
          ? "products"
          : "overview");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedRole = localStorage.getItem("site_role");
    if (savedRole) {
      setLocalIsAdmin(savedRole !== "restricted");
    }
    setLocalHideLocked(localStorage.getItem("hide_locked_folders") === "true");
    setIsCustomWorkspace(
      localStorage.getItem("site_custom_workspace") === "true",
    );
    setWorkspaceName(localStorage.getItem("site_workspace_name") || "");

    fetch("/api/auth")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setIsCustomWorkspace(Boolean(data.isCustomWorkspace));
        if (data.workspaceName) {
          setWorkspaceName(data.workspaceName);
          localStorage.setItem("site_workspace_name", data.workspaceName);
          localStorage.setItem("site_custom_workspace", "true");
        } else {
          localStorage.removeItem("site_custom_workspace");
          localStorage.removeItem("site_workspace_name");
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (foldersProp) return;
    fetch("/api/folders")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setLocalFolders(data);
      })
      .catch(() => {});
  }, [foldersProp]);

  useEffect(() => {
    if (activeCountProp !== undefined && archiveCountProp !== undefined) return;
    fetch("/api/products")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          const active = data.filter((p: any) => !p.archive).length;
          const arch = data.filter((p: any) => p.archive).length;
          setLocalActiveCount(active);
          setLocalArchiveCount(arch);
        }
      })
      .catch(() => {});
  }, [activeCountProp, archiveCountProp]);

  useEffect(() => {
    if (olxUnreadProp !== undefined) return;
    let active = true;
    const loadUnread = () => {
      if (document.hidden) return;
      fetch("/api/olx/accounts")
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          if (active && Array.isArray(data)) {
            setLocalOlxUnread(
              data.reduce(
                (sum: number, a: any) => sum + (a.unreadCount || 0),
                0,
              ),
            );
          }
        })
        .catch(() => {});
    };
    loadUnread();
    const timer = setInterval(loadUnread, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [olxUnreadProp]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (onSearchQueryChange && searchInputRef.current) {
          searchInputRef.current.focus();
        } else {
          onOpenCommandSearch?.();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSearchQueryChange, onOpenCommandSearch]);

  useEffect(() => {
    if (!brandMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (
        brandMenuRef.current &&
        !brandMenuRef.current.contains(e.target as Node)
      ) {
        setBrandMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [brandMenuOpen]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
  );

  const visibleFolders = hideLocked
    ? folders.filter((f) => f.allowedForSecondPassword)
    : folders;

  const guestVisibleCount = folders.filter(
    (f) => f.allowedForSecondPassword,
  ).length;

  const activeCount =
    activeCountProp ??
    localActiveCount ??
    folders.reduce((s, f) => s + (f._count?.products || 0), 0);
  const archiveCount = archiveCountProp ?? localArchiveCount ?? 0;
  const olxUnread = olxUnreadProp ?? localOlxUnread;

  const refreshFolders = async () => {
    try {
      const res = await fetch("/api/folders");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) {
        if (onFoldersChange) onFoldersChange(data);
        else setLocalFolders(data);
      }
    } catch {}
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setIsCreatingFolder(false);
      return;
    }
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (res.ok) {
        setNewFolderName("");
        setIsCreatingFolder(false);
        await refreshFolders();
      }
    } catch {}
  };

  const handleRenameFolder = async (folderId: string) => {
    const trimmed = editingFolderName.trim();
    if (!trimmed) {
      setEditingFolderId(null);
      return;
    }
    try {
      await fetch("/api/folders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: folderId, name: trimmed }),
      });
      await refreshFolders();
    } catch {}
    setEditingFolderId(null);
  };

  const handleToggleFolderGuest = async (folder: SidebarFolder) => {
    try {
      const res = await fetch("/api/folders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: folder.id,
          allowedForSecondPassword: !folder.allowedForSecondPassword,
        }),
      });
      if (res.ok) await refreshFolders();
    } catch {}
  };

  const handleToggleFolderPersonal = async (folder: SidebarFolder) => {
    try {
      const res = await fetch("/api/folders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: folder.id,
          isPersonal: !folder.isPersonal,
        }),
      });
      if (res.ok) await refreshFolders();
    } catch {}
  };

  const handleDeleteFolder = async (folder: SidebarFolder) => {
    const count = folderCounts?.[folder.id] ?? folder._count?.products ?? 0;
    if (count > 0) {
      alert(
        `Нельзя удалить папку "${folder.name}", так как в ней есть товары (${count} шт.). Сначала переместите их или удалите.`,
      );
      return;
    }
    if (!confirm(`Удалить папку "${folder.name}"?`)) return;
    try {
      const res = await fetch("/api/folders", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: folder.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Ошибка удаления");
      }
      if (selectedFolderId === folder.id && onSelectFolder) {
        onSelectFolder(null);
      }
      await refreshFolders();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Не удалось удалить папку");
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = folders.findIndex((f) => f.id === active.id);
    const newIndex = folders.findIndex((f) => f.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(folders, oldIndex, newIndex);
    if (onFoldersChange) onFoldersChange(reordered);
    else setLocalFolders(reordered);

    fetch("/api/folders", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: reordered.map((f) => f.id) }),
    }).catch(() => {});
  };

  const navigateSection = (section: SidebarNavSection) => {
    onCloseMobile?.();
    if (onSelectSection) {
      onSelectSection(section);
      return;
    }
    if (section === "overview") router.push("/");
    else if (section === "products") router.push("/?view=products");
    else if (section === "archive") router.push("/?activeTab=archive");
    else if (section === "olx") router.push("/olx");
    else if (section === "ai-import") router.push("/ai-import");
    else if (section === "calculator") {
      router.push(`/calculator?from=${encodeURIComponent(pathname || "/")}`);
    }
  };

  const handleFolderClick = (folderId: string) => {
    onCloseMobile?.();
    if (onSelectFolder) {
      onSelectFolder(selectedFolderId === folderId ? null : folderId);
    } else {
      router.push(`/?folderId=${folderId}`);
    }
  };

  const handleToggleGuestMode = () => {
    if (onToggleHideLockedFolders) {
      onToggleHideLockedFolders();
    } else {
      setLocalHideLocked((prev) => {
        const next = !prev;
        localStorage.setItem("hide_locked_folders", String(next));
        return next;
      });
    }
  };

  const navItems: {
    id: SidebarNavSection;
    label: string;
    icon: typeof LayoutGrid;
    badge?: number;
    badgeAccent?: boolean;
  }[] = [
    { id: "overview", label: "Обзор", icon: LayoutGrid },
    { id: "products", label: "Товары", icon: Package, badge: activeCount },
    {
      id: "olx",
      label: "OLX-чат",
      icon: MessageSquare,
      badge: olxUnread > 0 ? olxUnread : undefined,
      badgeAccent: true,
    },
    { id: "ai-import", label: "AI-импорт", icon: Sparkles },
    { id: "calculator", label: "Калькулятор", icon: Calculator },
    { id: "archive", label: "Архив", icon: Archive, badge: archiveCount },
  ];

  return (
    <aside className="flex flex-col w-[248px] shrink-0 h-full px-4 pt-[18px] pb-4 gap-1 select-none">
      {/* Brand */}
      <div className="relative pb-[14px] pl-1" ref={brandMenuRef}>
        <button
          type="button"
          onClick={() => setBrandMenuOpen((v) => !v)}
          className="w-full flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="bg-[var(--primary)] p-1.5 rounded-[8px] shrink-0 text-[var(--primary-foreground)]">
            <Package className="size-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold leading-tight text-foreground truncate">
              China Manager
            </p>
            <p className="text-[11px] leading-tight text-[var(--subtle-fg)] truncate">
              Pinduoduo → OLX
            </p>
          </div>
          <ChevronDown className="size-3.5 text-[var(--muted-fg)] group-hover:text-foreground transition-colors shrink-0" />
        </button>

        {brandMenuOpen && (
          <div className="absolute left-1 right-0 top-12 z-50 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xl p-1 text-[12px]">
            {onOpenPriceModal && (
              <button
                type="button"
                onClick={() => {
                  setBrandMenuOpen(false);
                  onCloseMobile?.();
                  onOpenPriceModal();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
              >
                <Coins className="size-3.5 text-[var(--primary)]" />
                Управление ценами
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setBrandMenuOpen(false);
                window.location.reload();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[7px] hover:bg-[var(--surface-2)] text-foreground text-left cursor-pointer"
            >
              <RefreshCw className="size-3.5 text-[var(--muted-fg)]" />
              Обновить данные
            </button>
          </div>
        )}
      </div>

      {/* Search (Ctrl+K) */}
      {onSearchQueryChange ? (
        <div className="flex items-center gap-2 bg-[var(--surface)] border border-[var(--border-subtle)] rounded-[8px] pl-2.5 pr-2 py-[7px] focus-within:border-[var(--primary)]/60 transition-colors">
          <Search className="size-3.5 text-[var(--subtle-fg)] shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery || ""}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Поиск товаров…"
            className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-[var(--subtle-fg)] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchQueryChange("")}
              className="text-[var(--muted-fg)] hover:text-foreground cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <span className="bg-[var(--surface-3)] px-1.5 py-px rounded-[4px] font-mono-num text-[10px] font-medium text-[var(--muted-fg)] shrink-0">
              Ctrl K
            </span>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onOpenCommandSearch?.()}
          className="flex items-center gap-2 bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/50 rounded-[8px] pl-2.5 pr-2 py-[7px] w-full text-left transition-colors cursor-pointer"
        >
          <Search className="size-3.5 text-[var(--subtle-fg)] shrink-0" />
          <span className="flex-1 text-[13px] text-[var(--subtle-fg)] truncate">
            Поиск товаров…
          </span>
          <span className="bg-[var(--surface-3)] px-1.5 py-px rounded-[4px] font-mono-num text-[10px] font-medium text-[var(--muted-fg)] shrink-0">
            Ctrl K
          </span>
        </button>
      )}

      <div className="h-2.5 shrink-0" />

      {/* Primary Nav */}
      <nav className="flex flex-col gap-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateSection(item.id)}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] w-full text-left transition-colors cursor-pointer ${
                isActive
                  ? "bg-[var(--surface-3)] text-foreground"
                  : "text-[var(--muted-fg)] hover:bg-[var(--surface)] hover:text-foreground"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              <span className="flex-1 text-[13px] font-medium truncate">
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono-num text-[12px] font-medium ${
                    item.badgeAccent
                      ? "text-[var(--primary)]"
                      : "text-[var(--subtle-fg)]"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="h-3.5 shrink-0" />

      {/* Folders Header */}
      <div className="flex items-center px-2.5 pb-1">
        <span className="flex-1 text-[11px] font-medium tracking-[0.66px] text-[var(--subtle-fg)] uppercase">
          ПАПКИ
        </span>
        <button
          type="button"
          onClick={() => setIsCreatingFolder(true)}
          title="Создать папку"
          className="p-0.5 rounded text-[var(--subtle-fg)] hover:text-foreground hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      {/* Inline Create Folder */}
      {isCreatingFolder && (
        <form
          onSubmit={handleCreateFolder}
          className="flex items-center gap-1 px-2 py-1 mb-1 rounded-[8px] bg-[var(--surface)] border border-[var(--primary)]/50"
        >
          <input
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setIsCreatingFolder(false);
                setNewFolderName("");
              }
            }}
            placeholder="Название папки…"
            className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-[var(--subtle-fg)] outline-none"
          />
          <button
            type="submit"
            className="p-1 rounded hover:bg-[var(--surface-2)] text-[var(--success)] cursor-pointer"
          >
            <Check className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCreatingFolder(false);
              setNewFolderName("");
            }}
            className="p-1 rounded hover:bg-[var(--surface-2)] text-[var(--muted-fg)] cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </form>
      )}

      {/* Folders List */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-0.5 min-h-[120px]">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={visibleFolders.map((f) => f.id)}
            strategy={verticalListSortingStrategy}
          >
            {visibleFolders.map((folder, idx) => (
              <SortableFolderRow
                key={folder.id}
                folder={folder}
                index={idx}
                count={
                  folderCounts?.[folder.id] ?? folder._count?.products ?? 0
                }
                isSelected={selectedFolderId === folder.id}
                isAdmin={isAdmin}
                isCustomWorkspace={isCustomWorkspace}
                isEditing={editingFolderId === folder.id}
                editingName={editingFolderName}
                setEditingName={setEditingFolderName}
                onStartEdit={() => {
                  setEditingFolderId(folder.id);
                  setEditingFolderName(folder.name);
                }}
                onCancelEdit={() => setEditingFolderId(null)}
                onSaveRename={() => handleRenameFolder(folder.id)}
                onToggleGuest={() => handleToggleFolderGuest(folder)}
                onTogglePersonal={() => handleToggleFolderPersonal(folder)}
                onDelete={() => handleDeleteFolder(folder)}
                onSelect={() => handleFolderClick(folder.id)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      {/* Bottom Workspace Settings (Custom workspace only) */}
      {isCustomWorkspace && (
        <button
          type="button"
          onClick={() => setWsSettingsOpen(true)}
          className="mt-2 w-full text-left rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--primary)]/40 px-3 py-2 transition-colors cursor-pointer"
          title="Изменить пароль, БД и ключи Cloudinary"
        >
          <div className="flex items-center gap-2">
            <Sliders className="size-3.5 shrink-0 text-[var(--primary)]" />
            <span className="flex-1 text-[12px] font-medium text-foreground">
              Настройки пространства
            </span>
          </div>
          <p className="text-[11px] text-[var(--subtle-fg)] mt-0.5 truncate">
            БД, Cloudinary и пароль
          </p>
        </button>
      )}

      {/* Bottom Admin Cards */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => setAiKeysOpen(true)}
          className="mt-2 w-full text-left rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--primary)]/40 px-3 py-2 transition-colors cursor-pointer"
          title="Настроить Google Gemini и резервные API-ключи"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="size-3.5 shrink-0 text-[var(--primary)]" />
            <span className="flex-1 text-[12px] font-medium text-foreground">
              AI и ключи API
            </span>
          </div>
          <p className="text-[11px] text-[var(--subtle-fg)] mt-0.5 truncate">
            Google Gemini в приложении
          </p>
        </button>
      )}

      {/* Bottom Guest Access Card (Default workspace Admin only) */}
      {isAdmin && !isCustomWorkspace && (
        <button
          type="button"
          onClick={handleToggleGuestMode}
          className={`mt-2 w-full text-left rounded-[10px] border px-3 py-2.5 transition-colors cursor-pointer ${
            hideLocked
              ? "bg-[var(--warning)]/10 border-[var(--warning)]/40"
              : "bg-[var(--surface)] border-[var(--border-subtle)] hover:border-[var(--primary)]/40"
          }`}
          title={
            hideLocked
              ? "Режим предпросмотра гостя включён. Нажмите, чтобы показать все папки."
              : "Нажмите, чтобы скрыть приватные папки (предпросмотр гостя)"
          }
        >
          <div className="flex items-center gap-2">
            <Users
              className={`size-3.5 shrink-0 ${
                hideLocked ? "text-[var(--warning)]" : "text-foreground"
              }`}
            />
            <span className="flex-1 text-[12px] font-medium text-foreground">
              Гостевой доступ
            </span>
            {hideLocked && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)]">
                Превью
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--subtle-fg)] mt-1 truncate">
            Гость видит {guestVisibleCount}{" "}
            {pluralizeRu(guestVisibleCount, "папку", "папки", "папок")} с
            иконкой
          </p>
        </button>
      )}

      {/* Theme Switcher */}
      <div className="flex items-center justify-between px-2.5 py-2 mt-1">
        <span className="text-[12px] text-[var(--muted-fg)]">Тема</span>
        <ThemeDots />
      </div>

      {/* Profile Footer */}
      <div className="flex items-center gap-2.5 pt-2 px-1.5">
        <div className="size-[30px] rounded-full bg-[var(--primary)]/18 flex items-center justify-center shrink-0">
          <span className="text-[13px] font-semibold text-[var(--primary)]">
            {isCustomWorkspace
              ? (workspaceName || "П").slice(0, 1).toUpperCase()
              : isAdmin
                ? "П"
                : "Н"}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-foreground leading-tight truncate">
            {isCustomWorkspace
              ? workspaceName || "Пространство"
              : isAdmin
                ? "Платон"
                : "Никита"}
          </p>
          <p className="text-[11px] text-[var(--subtle-fg)] leading-tight truncate">
            {isCustomWorkspace
              ? "Своё пространство"
              : isAdmin
                ? "Владелец"
                : "Неограниченный доступ"}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          title="Выйти из аккаунта"
          className="p-1.5 rounded-[7px] text-[var(--muted-fg)] hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="size-[15px]" />
        </button>
      </div>

      <AiKeysModal isOpen={aiKeysOpen} onClose={() => setAiKeysOpen(false)} />
      <WorkspaceSettingsModal
        isOpen={wsSettingsOpen}
        onClose={() => setWsSettingsOpen(false)}
        onSaved={(newName) => setWorkspaceName(newName)}
      />
    </aside>
  );
}
