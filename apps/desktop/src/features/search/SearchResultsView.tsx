import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { MessageSearchError } from "./MessageSearchError";
import { MessageSearchResults } from "./MessageSearchResults";
import { SearchFilterChips } from "./SearchFilterChips";
import { SearchScopeTabs } from "./SearchScopeTabs";
import { matchesFileModifiers, parseSearchQuery } from "./searchModifiers";
import { UnifiedEntityResults } from "./UnifiedEntityResults";
import { UnifiedSearchTabs } from "./UnifiedSearchTabs";
import {
  type SearchEntityTab,
  type SearchSortMode,
  searchChannelsUnified,
  searchFilesUnified,
  searchPeopleUnified,
  sortSearchHits,
} from "./unifiedSearch";
import { useSearchHits } from "./useSearchHits";

/** Full-pane Slack-style unified search results page across Messages, Files, Channels, People & Canvases. */
export function SearchResultsView() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const query = useAppStore((s) => s.searchQuery);
  const scope = useAppStore((s) => s.searchScope);
  const localReq = useAppStore((s) => s.searchLocalReq);
  const liveReq = useAppStore((s) => s.searchLiveReq);
  const conversations = useAppStore((s) => s.conversations);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const setSearchScope = useAppStore((s) => s.setSearchScope);
  const typeSearch = useAppStore((s) => s.typeSearch);
  const runSearch = useAppStore((s) => s.runSearch);
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const [viewState, setViewState] = useState<{ tab: SearchEntityTab; sort: SearchSortMode }>({
    tab: "messages",
    sort: "relevant",
  });

  const { modifiers, freeText } = useMemo(() => parseSearchQuery(query), [query]);
  const { hits, counts, tokens } = useSearchHits();
  const channelsById = useMemo(() => new Map(conversations.map((c) => [c.id, c])), [conversations]);

  const usersQuery = useQuery({
    queryKey: queryKeys.workspaceUsers(activeWorkspaceId ?? ""),
    queryFn: () => tauriApi.listWorkspaceUsers(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const filesQuery = useQuery({
    queryKey: queryKeys.workspaceFiles(activeWorkspaceId ?? ""),
    queryFn: () => tauriApi.listWorkspaceFiles(activeWorkspaceId!, 150),
    enabled: Boolean(activeWorkspaceId),
    staleTime: 60_000,
    retry: false,
  });

  const users = usersQuery.data ?? [];
  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const sortedHits = useMemo(
    () => sortSearchHits(hits, freeText, tokens, viewState.sort),
    [hits, freeText, tokens, viewState.sort],
  );
  const matchedFiles = useMemo(
    () =>
      searchFilesUnified(filesQuery.data ?? [], freeText, tokens, viewState.sort, false).filter(
        (item) => matchesFileModifiers(item, modifiers, channelsById, usersById),
      ),
    [filesQuery.data, freeText, tokens, viewState.sort, modifiers, channelsById, usersById],
  );
  const matchedCanvases = useMemo(
    () =>
      searchFilesUnified(filesQuery.data ?? [], freeText, tokens, viewState.sort, true).filter(
        (item) => matchesFileModifiers(item, modifiers, channelsById, usersById),
      ),
    [filesQuery.data, freeText, tokens, viewState.sort, modifiers, channelsById, usersById],
  );
  const matchedChannels = useMemo(
    () => searchChannelsUnified(conversations, freeText, tokens, viewState.sort),
    [conversations, freeText, tokens, viewState.sort],
  );
  const matchedPeople = useMemo(
    () => searchPeopleUnified(users, freeText, tokens),
    [users, freeText, tokens],
  );

  const entityCounts: Record<SearchEntityTab, number> = {
    messages: sortedHits.length,
    files: matchedFiles.length,
    channels: matchedChannels.length,
    people: matchedPeople.length,
    canvases: matchedCanvases.length,
  };

  const handleQueryChange = (next: string) => {
    if (!next.trim()) typeSearch("");
    else void runSearch(next);
  };

  const loadingLocal = localReq.status === "loading";
  const loadingLive = liveReq.status === "loading";
  const canRefresh = !loadingLocal && !loadingLive && Boolean(query.trim());
  const refresh = () => void runSearch(query);

  return (
    <main
      data-search-results-view="true"
      className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]"
    >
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
              <strong className="font-bold text-[var(--sl-text-primary)]">
                {freeText || query.trim() || "All messages"}
              </strong>
            </h1>
          </div>

          <button
            type="button"
            disabled={!canRefresh}
            onClick={refresh}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
          >
            <RefreshCw className={loadingLive ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh
          </button>
        </div>

        <UnifiedSearchTabs
          activeTab={viewState.tab}
          counts={entityCounts}
          sortMode={viewState.sort}
          onTabChange={(tab) => setViewState((p) => ({ ...p, tab }))}
          onSortChange={(sort) => setViewState((p) => ({ ...p, sort }))}
        />

        <SearchFilterChips
          query={query}
          modifiers={modifiers}
          conversations={conversations}
          users={users}
          onChangeQuery={handleQueryChange}
        />

        {viewState.tab === "messages" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SearchScopeTabs scope={scope} counts={counts} onChange={setSearchScope} />
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sl-text-muted)]">
              {(loadingLocal || loadingLive) && <Loader2 className="h-3 w-3 animate-spin" />}
              {sortedHits.length} {sortedHits.length === 1 ? "result" : "results"}
              {loadingLive ? " (syncing Slack...)" : ""}
            </span>
          </div>
        )}
      </header>

      {viewState.tab === "messages" && (
        <MessageSearchError
          local={localReq}
          live={liveReq}
          retryDisabled={!canRefresh}
          onRetry={refresh}
        />
      )}

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {viewState.tab !== "messages" && activeWorkspaceId ? (
          <UnifiedEntityResults
            workspaceId={activeWorkspaceId}
            activeTab={viewState.tab}
            tokens={tokens}
            files={matchedFiles}
            canvases={matchedCanvases}
            channels={matchedChannels}
            people={matchedPeople}
          />
        ) : (
          <MessageSearchResults
            hits={sortedHits}
            localStatus={localReq.status}
            liveStatus={liveReq.status}
            scope={scope}
            tokens={tokens}
            channelsById={channelsById}
            onOpen={openSearchHit}
          />
        )}
      </div>
    </main>
  );
}
