import { Loader2, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { formatShortcut, KEYS } from "@/lib/keyboard";
import { useAppStore } from "@/stores/useAppStore";
import { appendModifierPrefix, applyModifierSuggestion } from "./modifierAutocomplete";
import { SearchDropdown } from "./SearchDropdown";
import { removeModifierFromQuery, type SearchModifierKey } from "./searchModifiers";
import { type SearchItem, useSearchItems } from "./useSearchItems";

/** Slack-style inline quick-find box in the top bar (Mode 1). */
export function TopSearchBox() {
  const query = useAppStore((s) => s.searchQuery);
  const open = useAppStore((s) => s.searchInlineOpen);
  const enabled = useAppStore((s) => Boolean(s.activeWorkspaceId));
  const workspaceName = useAppStore(
    (s) => s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.name ?? null,
  );
  const conversations = useAppStore((s) => s.conversations);
  const loadingLocal = useAppStore((s) => s.searchLocalReq.status === "loading");
  const loadingLive = useAppStore((s) => s.searchLiveReq.status === "loading");
  const typeSearch = useAppStore((s) => s.typeSearch);
  const setSearchInlineOpen = useAppStore((s) => s.setSearchInlineOpen);
  const showSearchResults = useAppStore((s) => s.showSearchResults);
  const openPlace = useAppStore((s) => s.openPlace);
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const inputRef = useRef<HTMLInputElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const { items, tokens, modifiers } = useSearchItems();
  const listId = useId();
  const expanded = open && enabled;
  const selectedIndex = Math.min(activeIndex, Math.max(0, items.length - 1));
  const channelsById = useMemo(() => new Map(conversations.map((c) => [c.id, c])), [conversations]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else if (document.activeElement === inputRef.current) {
      inputRef.current?.blur();
    }
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);

  const applyModifier = (insertToken: string) => {
    typeSearch(applyModifierSuggestion(query, insertToken));
    inputRef.current?.focus();
  };

  const handleInsertModifierKey = (key: SearchModifierKey) => {
    typeSearch(appendModifierPrefix(query, key));
    inputRef.current?.focus();
  };

  const handleRemoveModifier = (index: number) => {
    typeSearch(removeModifierFromQuery(query, index));
    inputRef.current?.focus();
  };

  const activate = (item: SearchItem | undefined) => {
    if (!item) {
      if (query.trim()) showSearchResults();
      return;
    }
    if (item.type === "modifier") {
      applyModifier(item.suggestion.insertToken);
    } else if (item.type === "show") {
      showSearchResults();
    } else if (item.type === "place") {
      void openPlace(item.conversation.id);
    } else if (channelsById.has(item.hit.message.channelId)) {
      void openSearchHit(
        item.hit.message.channelId,
        item.hit.message.ts,
        item.hit.message.threadTs,
      );
    }
  };

  useKeyBindings(
    [
      {
        key: KEYS.ARROW_DOWN,
        allowInInput: true,
        enabled: items.length > 0,
        handler: () => setActiveIndex(Math.min(items.length - 1, selectedIndex + 1)),
      },
      {
        key: KEYS.ARROW_UP,
        allowInInput: true,
        enabled: items.length > 0,
        handler: () => setActiveIndex(Math.max(0, selectedIndex - 1)),
      },
      {
        key: KEYS.ENTER,
        allowInInput: true,
        enabled: items.length > 0 || Boolean(query.trim()),
        handler: () => activate(items[selectedIndex]),
      },
    ],
    { enabled: expanded, targetRef: inputRef },
  );

  return (
    <div
      className="relative w-full max-w-lg"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setSearchInlineOpen(false);
      }}
    >
      <div className="flex h-7 items-center gap-2 rounded-md bg-[var(--sl-topbar-search-bg)] px-3 text-xs text-[var(--sl-topbar-text)] focus-within:bg-[var(--sl-topbar-search-hover)]">
        <Search className="h-3.5 w-3.5 shrink-0 opacity-75" />
        <input
          ref={inputRef}
          role="combobox"
          aria-label={workspaceName ? `Search ${workspaceName}` : "Search workspace"}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={
            expanded && items.length ? `${listId}-${selectedIndex}` : undefined
          }
          disabled={!enabled}
          value={query}
          onFocus={() => setSearchInlineOpen(true)}
          onClick={() => setSearchInlineOpen(true)}
          onChange={(e) => {
            if (!open) setSearchInlineOpen(true);
            typeSearch(e.target.value);
          }}
          placeholder={
            workspaceName
              ? `Search ${workspaceName} (in:, from:, has:, before:, after:)`
              : "Connect a Slack workspace"
          }
          className="min-w-0 flex-1 bg-transparent placeholder-[var(--sl-topbar-text)]/70 focus:outline-none disabled:opacity-40"
        />
        {modifiers.length > 0 && (
          <span className="shrink-0 rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-semibold">
            {modifiers.length} {modifiers.length === 1 ? "filter" : "filters"}
          </span>
        )}
        {loadingLocal || loadingLive ? (
          <Loader2 className="h-3 w-3 shrink-0 animate-spin opacity-75" />
        ) : query ? (
          <button
            type="button"
            title="Clear"
            onClick={() => typeSearch("")}
            className="opacity-75 hover:opacity-100"
          >
            <X className="h-3 w-3" />
          </button>
        ) : (
          <kbd className="shrink-0 rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] opacity-80">
            {formatShortcut({ key: KEYS.K, mod: true })}
          </kbd>
        )}
      </div>

      {expanded && (
        <SearchDropdown
          listId={listId}
          query={query}
          items={items}
          tokens={tokens}
          modifiers={modifiers}
          activeIndex={selectedIndex}
          loadingLive={loadingLive}
          channelsById={channelsById}
          onHover={setActiveIndex}
          onActivate={activate}
          onInsertModifierKey={handleInsertModifierKey}
          onRemoveModifier={handleRemoveModifier}
        />
      )}
    </div>
  );
}
