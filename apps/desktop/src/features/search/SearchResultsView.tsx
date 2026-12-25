import { useMemo } from "react";
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { SearchResultCard } from "./SearchResultCard";
import { SearchScopeTabs } from "./SearchScopeTabs";
import { useSearchHits } from "./useSearchHits";

/** Full-pane Slack-style search results page (Mode 2: "Results for: <query>"). */
export function SearchResultsView() {
  const query = useAppStore((s) => s.searchQuery);
  const scope = useAppStore((s) => s.searchScope);
  const localReq = useAppStore((s) => s.searchLocalReq);
  const liveReq = useAppStore((s) => s.searchLiveReq);
  const conversations = useAppStore((s) => s.conversations);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const setSearchScope = useAppStore((s) => s.setSearchScope);
  const runSearch = useAppStore((s) => s.runSearch);
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const { hits, counts, tokens } = useSearchHits();
  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );

  const loadingLocal = localReq.status === "loading";
  const loadingLive = liveReq.status === "loading";
  const liveError = liveReq.status === "error" ? liveReq.error : null;

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      {/* Header matching real Slack's "Results for: <query>" view */}
      <header className="shrink-0 space-y-2.5 border-b border-[var(--sl-canvas-border)] px-6 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              title="Back to conversation (Esc)"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <h1 className="truncate text-lg font-normal text-[var(--sl-text-secondary)]">
              Results for:{" "}
              <strong className="font-bold text-[var(--sl-text-primary)]">{query.trim()}</strong>
            </h1>
          </div>

          <button
            type="button"
            disabled={loadingLocal || loadingLive || !query.trim()}
            onClick={() => void runSearch(query)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
          >
            <RefreshCw className={loadingLive ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh
          </button>
        </div>

        <SearchScopeTabs scope={scope} counts={counts} onChange={setSearchScope} />

        <div className="flex items-center gap-3 text-xs text-[var(--sl-text-muted)]">
          <span>
            Sorted by <span className="font-medium text-[var(--sl-link)]">Most recent</span>
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1.5">
            {(loadingLocal || loadingLive) && <Loader2 className="h-3 w-3 animate-spin" />}
            {hits.length} {hits.length === 1 ? "result" : "results"}
            {loadingLive ? " (syncing Slack...)" : ""}
          </span>
        </div>
      </header>

      {liveError && (
        <div className="flex items-center gap-2 border-b border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-6 py-2.5 text-xs text-[var(--sl-danger-text)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            Official Slack search unavailable ({liveError.message}). Showing local FTS5 archive
            results.
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {hits.length === 0 ? (
          loadingLocal || loadingLive ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching {loadingLocal ? "local FTS5 index" : "official Slack"}...
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
              No matching messages{scope !== "all" ? ` in ${scope}` : ""}.
            </div>
          )
        ) : (
          <div className="mx-auto max-w-4xl space-y-3">
            {hits.map((hit) => {
              const channel = channelsById.get(hit.message.channelId) ?? null;
              return (
                <SearchResultCard
                  key={`${hit.message.channelId}-${hit.message.ts}`}
                  hit={hit}
                  tokens={tokens}
                  channel={channel}
                  onOpen={
                    channel
                      ? () =>
                          void openSearchHit(
                            hit.message.channelId,
                            hit.message.ts,
                            hit.message.threadTs,
                          )
                      : null
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
