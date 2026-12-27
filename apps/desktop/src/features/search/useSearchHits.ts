import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import {
  filterHits,
  mergeSearchHits,
  tokenizeQuery,
  type SearchHit,
  type SearchScope,
} from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { matchesSearchModifiers, parseSearchQuery } from "./searchModifiers";

const SCOPES: SearchScope[] = ["all", "official", "local", "archive"];

/** Derives merged hits (with client-side modifier filtering), per-scope counts and highlight tokens. */
export function useSearchHits(): {
  allHits: SearchHit[];
  hits: SearchHit[];
  counts: Record<SearchScope, number>;
  tokens: string[];
} {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const searchLocal = useAppStore((s) => s.searchLocal);
  const searchLive = useAppStore((s) => s.searchLive);
  const searchScope = useAppStore((s) => s.searchScope);
  const searchQuery = useAppStore((s) => s.searchQuery);

  const usersQuery = useQuery({
    queryKey: queryKeys.workspaceUsers(activeWorkspaceId ?? ""),
    queryFn: () => tauriApi.listWorkspaceUsers(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const { modifiers, freeText } = useMemo(() => parseSearchQuery(searchQuery), [searchQuery]);
  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );
  const usersById = useMemo(
    () => new Map((usersQuery.data ?? []).map((u) => [u.id, u])),
    [usersQuery.data],
  );

  const allHits = useMemo(() => {
    const merged = mergeSearchHits(searchLocal, searchLive);
    if (modifiers.length === 0) return merged;
    return merged.filter((hit) => matchesSearchModifiers(hit, modifiers, channelsById, usersById));
  }, [searchLocal, searchLive, modifiers, channelsById, usersById]);

  const hits = useMemo(() => filterHits(allHits, searchScope), [allHits, searchScope]);
  const counts = useMemo(
    () =>
      Object.fromEntries(SCOPES.map((s) => [s, filterHits(allHits, s).length])) as Record<
        SearchScope,
        number
      >,
    [allHits],
  );
  const tokens = useMemo(() => tokenizeQuery(freeText), [freeText]);

  return { allHits, hits, counts, tokens };
}
