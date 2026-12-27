import { FileText, Hash, Layers, MessageSquare, Users } from "lucide-react";
import type { SearchEntityTab, SearchSortMode } from "./unifiedSearch";

interface UnifiedSearchTabsProps {
  activeTab: SearchEntityTab;
  counts: Record<SearchEntityTab, number>;
  sortMode: SearchSortMode;
  onTabChange: (tab: SearchEntityTab) => void;
  onSortChange: (sort: SearchSortMode) => void;
}

const ENTITY_TABS: ReadonlyArray<{
  id: SearchEntityTab;
  label: string;
  icon: typeof MessageSquare;
}> = [
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "files", label: "Files", icon: FileText },
  { id: "channels", label: "Channels", icon: Hash },
  { id: "people", label: "People", icon: Users },
  { id: "canvases", label: "Canvases", icon: Layers },
];

/** Unified Slack search entity tabs (Messages, Files, Channels, People, Canvases) + sort toggle. */
export function UnifiedSearchTabs({
  activeTab,
  counts,
  sortMode,
  onTabChange,
  onSortChange,
}: UnifiedSearchTabsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1" role="tablist">
        {ENTITY_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-search-entity-tab={id}
              onClick={() => onTabChange(id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-[var(--sl-link)] bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "border-transparent text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]/60 hover:text-[var(--sl-text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
              <span className="rounded-full bg-[var(--sl-badge-bg)] px-1.5 py-0.2 font-mono text-[10px] text-[var(--sl-text-secondary)]">
                {counts[id]}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab !== "people" && (
        <div className="inline-flex items-center rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-0.5 text-[11px]">
          {(
            [
              { id: "relevant", label: "Most relevant" },
              { id: "recent", label: "Most recent" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-search-sort={opt.id}
              aria-pressed={sortMode === opt.id}
              onClick={() => onSortChange(opt.id)}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                sortMode === opt.id
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
