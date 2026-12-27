import { useState } from "react";
import { Calendar, ChevronDown, Hash, Paperclip, User, X } from "lucide-react";
import { cn } from "@/components/ui";
import type { Conversation, WorkspaceUser } from "@/types";
import {
  addModifierToQuery,
  clearModifiersFromQuery,
  removeModifierFromQuery,
  type SearchModifier,
  type SearchModifierKey,
} from "./searchModifiers";
import {
  ModifierGlyph,
  SearchFilterPopover,
  type FilterPopoverKind,
} from "./SearchFilterPopover";

interface SearchFilterChipsProps {
  query: string;
  modifiers: SearchModifier[];
  conversations: Conversation[];
  users: WorkspaceUser[];
  onChangeQuery: (nextQuery: string) => void;
}

const QUICK_FILTERS: ReadonlyArray<{
  kind: FilterPopoverKind;
  label: string;
  icon: typeof User;
}> = [
  { kind: "from", label: "From", icon: User },
  { kind: "in", label: "In", icon: Hash },
  { kind: "has", label: "Has", icon: Paperclip },
  { kind: "date", label: "Date", icon: Calendar },
];

/** Slack-style filter bar + removable modifier chips for SearchResultsView. */
export function SearchFilterChips({
  query,
  modifiers,
  conversations,
  users,
  onChangeQuery,
}: SearchFilterChipsProps) {
  const [openPopover, setOpenPopover] = useState<FilterPopoverKind | null>(null);

  const handleSelect = (key: SearchModifierKey, value: string) => {
    onChangeQuery(addModifierToQuery(query, key, value));
    setOpenPopover(null);
  };

  return (
    <div data-search-filter-bar="true" className="flex flex-wrap items-center gap-1.5">
      {QUICK_FILTERS.map(({ kind, label, icon: Icon }) => {
        const active = openPopover === kind;
        return (
          <div key={kind} className="relative">
            <button
              type="button"
              data-search-filter-btn={kind}
              aria-expanded={active}
              onClick={() => setOpenPopover(active ? null : kind)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-[var(--sl-link)] bg-[var(--sl-canvas-surface)] text-[var(--sl-text-primary)]"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]",
              )}
            >
              <Icon className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
              <span>{label}</span>
              <ChevronDown className="h-3 w-3 text-[var(--sl-text-muted)]" />
            </button>
            {active && (
              <SearchFilterPopover
                kind={kind}
                conversations={conversations}
                users={users}
                onSelect={handleSelect}
                onClose={() => setOpenPopover(null)}
              />
            )}
          </div>
        );
      })}

      {modifiers.length > 0 && (
        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" aria-hidden="true" />
      )}

      {modifiers.map((mod, idx) => (
        <span
          key={`${mod.raw}-${idx}`}
          data-search-filter-chip={mod.raw}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-1 text-xs"
        >
          <ModifierGlyph kind={mod.key} />
          <span className="text-[var(--sl-text-muted)]">{mod.key}:</span>
          <span className="font-semibold text-[var(--sl-text-primary)]">{mod.value}</span>
          <button
            type="button"
            aria-label={`Remove filter ${mod.raw}`}
            onClick={() => onChangeQuery(removeModifierFromQuery(query, idx))}
            className="ml-0.5 rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {modifiers.length >= 2 && (
        <button
          type="button"
          onClick={() => onChangeQuery(clearModifiersFromQuery(query))}
          className="px-1.5 py-1 text-xs text-[var(--sl-link)] hover:underline"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
