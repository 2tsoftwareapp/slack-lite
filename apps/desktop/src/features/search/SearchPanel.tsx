import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { SearchInputBar } from "./SearchInputBar";
import { SearchRecents } from "./SearchRecents";
import { SearchResultRow } from "./SearchResultRow";
import { SearchScopeTabs } from "./SearchScopeTabs";
import { useRecentSearches } from "./useRecentSearches";
import { useSearchHits } from "./useSearchHits";

const DEBOUNCE_MS = 300;

export function SearchPanel() {
  const {
    searchOpen,
    searchQuery,
    searchScope,
    searchLocalReq,
    searchLiveReq,
    conversations,
    setSearchOpen,
    setSearchScope,
    runSearch,
    openSearchHit,
  } = useAppStore();
  const { hits, counts, tokens } = useSearchHits();
  const { recent, remember, clear } = useRecentSearches();

  const [input, setInput] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounced = useDebouncedValue(input, DEBOUNCE_MS);
  // Tracks the last query sent so a late debounce tick never overrides a newer Enter-submit.
  const lastRunRef = useRef("");

  useEffect(() => {
    if (!searchOpen) {
      setInput("");
      lastRunRef.current = "";
      return;
    }
    if (debounced === lastRunRef.current) return;
    lastRunRef.current = debounced;
    void runSearch(debounced);
  }, [debounced, searchOpen, runSearch]);

  useEffect(() => setActiveIndex(-1), [searchQuery, searchScope]);

  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );

  const openHit = (index: number) => {
    const hit = hits[index];
    if (!hit || !channelsById.has(hit.message.channelId)) return;
    remember(searchQuery);
    void openSearchHit(hit.message.channelId, hit.message.ts, hit.message.threadTs);
  };

  useKeyBindings(
    [
      {
        key: KEYS.ARROW_DOWN,
        allowInInput: true,
        enabled: searchOpen && hits.length > 0,
        handler: () => setActiveIndex((i) => Math.min(hits.length - 1, i + 1)),
      },
      {
        key: KEYS.ARROW_UP,
        allowInInput: true,
        enabled: searchOpen && hits.length > 0,
        handler: () => setActiveIndex((i) => Math.max(-1, i - 1)),
      },
    ],
    { enabled: searchOpen },
  );

  if (!searchOpen) return null;

  const loadingLocal = searchLocalReq.status === "loading";
  const loadingLive = searchLiveReq.status === "loading";
  const liveError = searchLiveReq.status === "error" ? searchLiveReq.error : null;
  const hasQuery = searchQuery.trim().length > 0;

  const handleSubmit = () => {
    if (activeIndex >= 0) {
      openHit(activeIndex);
      return;
    }
    lastRunRef.current = input;
    remember(input);
    void runSearch(input);
  };

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
      <SearchInputBar
        value={input}
        busy={loadingLocal || loadingLive}
        onChange={setInput}
        onSubmit={handleSubmit}
        onClose={() => setSearchOpen(false)}
      />
      <SearchScopeTabs scope={searchScope} counts={counts} onChange={setSearchScope} />

      {liveError && (
        <div className="flex items-start gap-2 border-b border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-[11px] text-[var(--sl-danger-text)]">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          <span>Slack search unavailable ({liveError.message}). Showing local archive only.</span>
        </div>
      )}

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {!hasQuery ? (
          <SearchRecents recent={recent} onPick={setInput} onClear={clear} />
        ) : hits.length === 0 ? (
          loadingLocal || loadingLive ? (
            <div className="flex items-center gap-2 py-6 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching {loadingLocal ? "local archive" : "Slack"}...
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-[var(--sl-text-muted)]">
              No matching messages{searchScope !== "all" ? " in this scope" : ""}.
            </p>
          )
        ) : (
          hits.map((hit, index) => {
            const channel = channelsById.get(hit.message.channelId);
            return (
              <SearchResultRow
                key={`${hit.message.channelId}-${hit.message.ts}`}
                hit={hit}
                tokens={tokens}
                active={index === activeIndex}
                channelLabel={channel ? formatConversationName(channel) : null}
                onOpen={channel ? () => openHit(index) : null}
              />
            );
          })
        )}
        {hasQuery && hits.length > 0 && loadingLive && (
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--sl-text-muted)]">
            <Loader2 className="h-3 w-3 animate-spin" />
            Fetching official Slack results...
          </p>
        )}
      </div>
    </aside>
  );
}
