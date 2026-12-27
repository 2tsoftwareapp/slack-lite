import { Bookmark, BookUser, ListFilter, MessageSquareText, SendHorizontal } from "lucide-react";
import { cn } from "@/components/ui";
import { useI18n } from "@/lib/i18n/i18nStore";
import type { HomeSubView } from "@/stores/slices/types";

interface SidebarTopShortcutsProps {
  activeSubView: HomeSubView;
  unreadCount: number;
  draftCount: number;
  savedCount: number;
  onSelect: (view: HomeSubView) => void;
}

export function SidebarTopShortcuts({
  activeSubView,
  unreadCount,
  draftCount,
  savedCount,
  onSelect,
}: SidebarTopShortcutsProps) {
  const { t } = useI18n();
  const item = (
    id: HomeSubView,
    label: string,
    Icon: typeof ListFilter,
    badge?: number,
    highlightUnread?: boolean,
  ) => {
    const active = activeSubView === id;
    return (
      <button
        type="button"
        onClick={() => onSelect(id)}
        className={cn(
          "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors",
          active
            ? "bg-[var(--sl-sidebar-active-bg)] font-semibold text-[var(--sl-sidebar-active-text)]"
            : highlightUnread
              ? "font-semibold text-[var(--sl-sidebar-text)] hover:bg-[var(--sl-sidebar-hover)]"
              : "text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]",
        )}
      >
        <span className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 shrink-0 opacity-85" />
          <span>{label}</span>
        </span>
        {badge !== undefined && badge > 0 && (
          <span className="rounded-full bg-black/25 px-1.5 font-mono text-[10px] font-semibold">
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="mb-3 space-y-0.5 border-b border-[var(--sl-sidebar-border)]/70 pb-2.5">
      {item("unreads", t("sidebar.unreads"), ListFilter, unreadCount, unreadCount > 0)}
      {item("threads", t("sidebar.threads"), MessageSquareText)}
      {item("drafts", t("sidebar.drafts"), SendHorizontal, draftCount)}
      {item("saved", t("sidebar.saved"), Bookmark, savedCount)}
      {item("directories", t("sidebar.directories"), BookUser)}
    </div>
  );
}
