import { Loader2, Search } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { snippetAround, toPlainSnippet } from "@/lib/searchHits";
import type { Conversation } from "@/types";
import { HighlightedText } from "./HighlightedText";
import { PlaceGlyph } from "./PlaceGlyph";
import { SearchDropdownHeader } from "./SearchDropdownHeader";
import { ModifierGlyph } from "./SearchFilterPopover";
import { KIND_META } from "./searchKinds";
import type { SearchModifier, SearchModifierKey } from "./searchModifiers";
import type { SearchItem } from "./useSearchItems";

interface SearchDropdownProps {
  query: string;
  items: SearchItem[];
  tokens: string[];
  modifiers: SearchModifier[];
  activeIndex: number;
  loadingLive: boolean;
  channelsById: Map<string, Conversation>;
  onHover: (index: number) => void;
  onActivate: (item: SearchItem) => void;
  onInsertModifierKey: (key: SearchModifierKey) => void;
  onRemoveModifier: (index: number) => void;
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sl-text-secondary)]">
      {children}
    </kbd>
  );
}

function rowClass(active: boolean) {
  return cn(
    "flex w-full items-center gap-3 px-4 py-2 text-left text-[13px] text-[var(--sl-text-primary)]",
    active ? "bg-[var(--sl-canvas-hover)]" : "hover:bg-[var(--sl-canvas-hover)]",
  );
}

export function SearchDropdown({
  query,
  items,
  tokens,
  modifiers,
  activeIndex,
  loadingLive,
  channelsById,
  onHover,
  onActivate,
  onInsertModifierKey,
  onRemoveModifier,
}: SearchDropdownProps) {
  const hasQuery = query.trim().length > 0;
  const firstMod = items.findIndex((i) => i.type === "modifier");
  const firstHit = items.findIndex((i) => i.type === "hit");
  const firstPlace = items.findIndex((i) => i.type === "place");

  return (
    <div
      data-search-dropdown="true"
      onMouseDown={(e) => e.preventDefault()}
      className="absolute top-full left-1/2 z-50 mt-1.5 w-[min(640px,92vw)] -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-2xl"
    >
      <SearchDropdownHeader
        modifiers={modifiers}
        onInsertModifierKey={onInsertModifierKey}
        onRemoveModifier={onRemoveModifier}
      />

      <div className="max-h-[60vh] overflow-y-auto py-1.5">
        {!hasQuery && (
          <p className="px-4 py-1.5 text-xs text-[var(--sl-text-muted)]">Recent places</p>
        )}
        {items.length === 0 && (
          <p className="px-4 py-4 text-xs text-[var(--sl-text-muted)]">Nothing here yet.</p>
        )}

        {items.map((item, index) => {
          const active = index === activeIndex;
          const enter = active ? <Kbd>Enter</Kbd> : null;

          if (item.type === "modifier") {
            const { suggestion } = item;
            return (
              <div key={`mod-${suggestion.id}`}>
                {index === firstMod && (
                  <p className="px-4 pt-1.5 pb-1 text-[11px] font-semibold text-[var(--sl-text-muted)]">
                    Search modifiers
                  </p>
                )}
                <button
                  type="button"
                  data-modifier-suggestion={suggestion.id}
                  className={rowClass(active)}
                  onMouseEnter={() => onHover(index)}
                  onClick={() => onActivate(item)}
                >
                  <ModifierGlyph kind={suggestion.key} />
                  <span className="min-w-0 flex-1 truncate font-medium">{suggestion.label}</span>
                  <span className="shrink-0 text-xs text-[var(--sl-text-muted)]">
                    {suggestion.description}
                  </span>
                  {active && <Kbd>Tab</Kbd>}
                </button>
              </div>
            );
          }

          if (item.type === "show") {
            return (
              <button
                key="show"
                type="button"
                className={rowClass(active)}
                onMouseEnter={() => onHover(index)}
                onClick={() => onActivate(item)}
              >
                <Search className="h-4 w-4 shrink-0 text-[var(--sl-text-muted)]" />
                <span className="flex-1 truncate">
                  Show results for: <strong>{query.trim()}</strong>
                </span>
                {enter}
              </button>
            );
          }

          if (item.type === "place") {
            return (
              <div key={`place-${item.conversation.id}`}>
                {hasQuery && index === firstPlace && (
                  <p className="px-4 pt-2 pb-1 text-[11px] font-semibold text-[var(--sl-text-muted)]">
                    Channels &amp; people
                  </p>
                )}
                <button
                  type="button"
                  className={rowClass(active)}
                  onMouseEnter={() => onHover(index)}
                  onClick={() => onActivate(item)}
                >
                  <PlaceGlyph conversation={item.conversation} />
                  <span className="flex-1 truncate">
                    <HighlightedText
                      text={formatConversationName(item.conversation)}
                      tokens={tokens}
                    />
                  </span>
                  {enter}
                </button>
              </div>
            );
          }

          const { message, kind } = item.hit;
          const meta = KIND_META[kind];
          const channel = channelsById.get(message.channelId);
          return (
            <div key={`hit-${message.channelId}-${message.ts}`}>
              {index === firstHit && (
                <p className="px-4 pt-2 pb-1 text-[11px] font-semibold text-[var(--sl-text-muted)]">
                  Messages
                </p>
              )}
              <button
                type="button"
                disabled={!channel}
                className={cn(rowClass(active), "disabled:opacity-60")}
                onMouseEnter={() => onHover(index)}
                onClick={() => onActivate(item)}
              >
                <span
                  title={`${meta.label}: ${meta.description}`}
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[11px] text-[var(--sl-text-muted)]">
                    <span className="truncate font-semibold text-[var(--sl-text-primary)]">
                      {message.userName || message.userId || "Unknown"}
                    </span>
                    {channel && (
                      <span className="truncate">· {formatConversationName(channel)}</span>
                    )}
                    <span
                      className="ml-auto shrink-0 rounded px-1.5 py-0.2 text-[10px] font-semibold"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </span>
                  <span className="block truncate text-xs text-[var(--sl-text-secondary)]">
                    <HighlightedText
                      text={snippetAround(toPlainSnippet(message.text), tokens)}
                      tokens={tokens}
                    />
                  </span>
                </span>
                {enter}
              </button>
            </div>
          );
        })}

        {hasQuery && loadingLive && (
          <p className="flex items-center gap-1.5 px-4 py-2 text-[11px] text-[var(--sl-text-muted)]">
            <Loader2 className="h-3 w-3 animate-spin" />
            Fetching official Slack results...
          </p>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--sl-canvas-border)] px-4 py-2 text-xs text-[var(--sl-text-muted)]">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          Select
          <Kbd>Tab</Kbd>
          Complete
        </span>
        <span className="flex items-center gap-3">
          {Object.entries(KIND_META).map(([kind, meta]) => (
            <span key={kind} title={meta.description} className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
              {meta.label}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
