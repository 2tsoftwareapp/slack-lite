import { cn } from "@/components/ui";
import type { SearchScope } from "@/lib/searchHits";
import { KIND_META } from "./searchKinds";

interface SearchScopeTabsProps {
  scope: SearchScope;
  counts: Record<SearchScope, number>;
  onChange: (scope: SearchScope) => void;
}

const TABS: { id: SearchScope; label: string; title: string; color?: string }[] = [
  { id: "all", label: "All", title: "Official Slack + local SQLite + >90d archive" },
  {
    id: "official",
    label: "Official",
    title: KIND_META.official.description,
    color: KIND_META.official.color,
  },
  {
    id: "local",
    label: "Local",
    title: KIND_META.local.description,
    color: KIND_META.local.color,
  },
  {
    id: "archive",
    label: "Archive (>90d)",
    title: KIND_META.archive.description,
    color: KIND_META.archive.color,
  },
];

export function SearchScopeTabs({ scope, counts, onChange }: SearchScopeTabsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {TABS.map((tab) => {
        const active = scope === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            title={tab.title}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              active
                ? "border-transparent bg-[var(--sl-accent)] text-[var(--sl-accent-fg)]"
                : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]",
            )}
          >
            {tab.color && (
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: active ? "currentColor" : tab.color }}
              />
            )}
            <span>{tab.label}</span>
            <span className="font-mono text-[11px] opacity-80">{counts[tab.id]}</span>
          </button>
        );
      })}
    </div>
  );
}
