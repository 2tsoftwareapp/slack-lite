import { Filter, Search, X } from "lucide-react";
import { cn } from "@/components/ui";

interface SidebarFilterBarProps {
  filter: string;
  unreadsOnly: boolean;
  onFilterChange: (value: string) => void;
  onToggleUnreadsOnly: () => void;
}

export function SidebarFilterBar({
  filter,
  unreadsOnly,
  onFilterChange,
  onToggleUnreadsOnly,
}: SidebarFilterBarProps) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-sidebar-text-muted)]" />
        <input
          type="text"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
          placeholder="Find a conversation..."
          className="w-full rounded-md border border-[var(--sl-sidebar-border)] bg-black/15 py-1.5 pr-7 pl-8 text-xs text-[var(--sl-sidebar-text)] placeholder-[var(--sl-sidebar-text-muted)] focus:border-[var(--sl-sidebar-text-muted)]/60 focus:outline-none"
        />
        {filter && (
          <button
            type="button"
            onClick={() => onFilterChange("")}
            className="absolute top-1.5 right-2 rounded p-0.5 text-[var(--sl-sidebar-text-muted)] hover:text-[var(--sl-sidebar-text)]"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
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
    </div>
  );
}
