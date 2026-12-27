import { X } from "lucide-react";
import { MODIFIER_DEFS, type SearchModifier, type SearchModifierKey } from "./searchModifiers";

interface SearchDropdownHeaderProps {
  modifiers: SearchModifier[];
  onInsertModifierKey: (key: SearchModifierKey) => void;
  onRemoveModifier: (index: number) => void;
}

/** Quick-insert modifier pills + active removable filter chips inside SearchDropdown. */
export function SearchDropdownHeader({
  modifiers,
  onInsertModifierKey,
  onRemoveModifier,
}: SearchDropdownHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--sl-canvas-border)] px-4 py-2">
      <span className="text-[11px] font-medium text-[var(--sl-text-muted)]">Narrow search:</span>
      {MODIFIER_DEFS.slice(0, 6).map((def) => (
        <button
          key={def.key}
          type="button"
          data-search-modifier-pill={def.key}
          onClick={() => onInsertModifierKey(def.key)}
          title={def.description}
          className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)] hover:border-[var(--sl-link)] hover:text-[var(--sl-text-primary)]"
        >
          {def.label}
        </button>
      ))}
      {modifiers.map((mod, idx) => (
        <span
          key={`${mod.raw}-${idx}`}
          data-dropdown-filter-chip={mod.raw}
          className="inline-flex items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[11px]"
        >
          <span className="text-[var(--sl-text-muted)]">{mod.key}:</span>
          <span className="font-semibold text-[var(--sl-text-primary)]">{mod.value}</span>
          <button
            type="button"
            aria-label={`Remove ${mod.raw}`}
            onClick={() => onRemoveModifier(idx)}
            className="text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  );
}
