import { useMemo } from "react";
import { useAppStore } from "@/stores/useAppStore";
import {
  filterHits,
  mergeSearchHits,
  tokenizeQuery,
  type SearchHit,
  type SearchScope,
} from "@/lib/searchHits";

const SCOPES: SearchScope[] = ["all", "official", "local", "archive"];

/** Derives merged hits, scope-filtered hits, per-scope counts and highlight tokens. */
export function useSearchHits(): {
  allHits: SearchHit[];
  hits: SearchHit[];
  counts: Record<SearchScope, number>;
  tokens: string[];
} {
  const searchLocal = useAppStore((s) => s.searchLocal);
  const searchLive = useAppStore((s) => s.searchLive);
  const searchScope = useAppStore((s) => s.searchScope);
  const searchQuery = useAppStore((s) => s.searchQuery);

  const allHits = useMemo(() => mergeSearchHits(searchLocal, searchLive), [searchLocal, searchLive]);
  const hits = useMemo(() => filterHits(allHits, searchScope), [allHits, searchScope]);
  const counts = useMemo(
    () =>
      Object.fromEntries(SCOPES.map((s) => [s, filterHits(allHits, s).length])) as Record<
        SearchScope,
        number
      >,
    [allHits],
  );
  const tokens = useMemo(() => tokenizeQuery(searchQuery), [searchQuery]);

  return { allHits, hits, counts, tokens };
}
