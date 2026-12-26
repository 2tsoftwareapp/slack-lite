import { ArrowDownAZ, Clock, Filter, Flame, FolderPlus, Search, X } from "lucide-react";
import { cn } from "@/components/ui";
import type { SidebarSortMode } from "./useCustomSections";

interface SidebarFilterBarProps {
  filter: string;
  unreadsOnly: boolean;
  sortMode: SidebarSortMode;
  onFilterChange: (value: string) => void;
  onToggleUnreadsOnly: () => void;
  onCycleSortMode: () => void;
  onCreateSection: () => void;
}

const SORT_META: Record<SidebarSortMode, { icon: typeof ArrowDownAZ; title: string }> = {
  alphabetical: { icon: ArrowDownAZ, title: "Sort: A–Z (click for Recent)" },
  recent: { icon: Clock, title: "Sort: Recent activity (click for Priority)" },
  priority: { icon: Flame, title: "Sort: Priority / unreads first (click for A–Z)" },
};

export function SidebarFilterBar({
  filter,
  unreadsOnly,
  sortMode,
  onFilterChange,
  onToggleUnreadsOnly,
  onCycleSortMode,
  onCreateSection,
}: SidebarFilterBarProps) {
  const SortIcon = SORT_META[sortMode].icon;
  return (
    <div className="flex items-center gap-1 px-3 py-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-sidebar-text-muted)]" />
        <input
          type="text"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
          placeholder="Find..."
          className="w-full rounded-md border border-[var(--sl-sidebar-border)] bg-black/15 py-1.5 pr-6 pl-8 text-xs text-[var(--sl-sidebar-text)] placeholder-[var(--sl-sidebar-text-muted)] focus:border-[var(--sl-sidebar-text-muted)]/60 focus:outline-none"
        />
        {filter && (
          <button
            type="button"
            onClick={() => onFilterChange("")}
            className="absolute top-1.5 right-1.5 rounded p-0.5 text-[var(--sl-sidebar-text-muted)] hover:text-[var(--sl-sidebar-text)]"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      <button
        type="button"
        title={SORT_META[sortMode].title}
        onClick={onCycleSortMode}
        className={cn(
          "rounded-md border p-1.5 transition-colors",
          sortMode !== "alphabetical"
            ? "border-[var(--sl-sidebar-active-bg)] bg-[var(--sl-sidebar-active-bg)] text-[var(--sl-sidebar-active-text)]"
            : "border-[var(--sl-sidebar-border)] bg-black/15 text-[var(--sl-sidebar-text-muted)] hover:text-[var(--sl-sidebar-text)]",
        )}
      >
        <SortIcon className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title={unreadsOnly ? "Showing unreads only (click to show all)" : "Filter unreads only"}
        onClick={onToggleUnreadsOnly}
        className={cn(
          "rounded-md border p-1.5 transition-colors",
          unreadsOnly
            ? "border-[var(--sl-sidebar-active-bg)] bg-[var(--sl-sidebar-active-bg)] text-[var(--sl-sidebar-active-text)]"
            : "border-[var(--sl-sidebar-border)] bg-black/15 text-[var(--sl-sidebar-text-muted)] hover:text-[var(--sl-sidebar-text)]",
        )}
      >
        <Filter className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Create custom section"
        onClick={onCreateSection}
        className="rounded-md border border-[var(--sl-sidebar-border)] bg-black/15 p-1.5 text-[var(--sl-sidebar-text-muted)] transition-colors hover:text-[var(--sl-sidebar-text)]"
      >
        <FolderPlus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
