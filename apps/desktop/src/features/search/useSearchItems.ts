import { useMemo } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { normalizeText, type SearchHit } from "@/lib/searchHits";
import type { Conversation } from "@/types";
import { useSearchHits } from "./useSearchHits";

export type SearchItem =
  | { type: "show" }
  | { type: "place"; conversation: Conversation }
  | { type: "hit"; hit: SearchHit };

const MAX_PLACES = 5;
const MAX_INLINE_HITS = 5;

/** Flat, keyboard-navigable item list for the inline quick-find dropdown. */
export function useSearchItems(): { items: SearchItem[]; tokens: string[] } {
  const query = useAppStore((s) => s.searchQuery);
  const workspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const recentPlaces = useAppStore((s) => s.recentPlaces);
  const { allHits, tokens } = useSearchHits();

  const items = useMemo<SearchItem[]>(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      const byId = new Map(conversations.map((c) => [c.id, c]));
      const recent = (workspaceId ? (recentPlaces[workspaceId] ?? []) : [])
        .map((id) => byId.get(id))
        .filter((c): c is Conversation => Boolean(c));
      const places = recent.length > 0 ? recent : conversations;
      return places.slice(0, MAX_PLACES).map((conversation) => ({ type: "place", conversation }));
    }

    const needle = normalizeText(trimmed);
    const matches = conversations
      .filter((c) => normalizeText(formatConversationName(c)).includes(needle))
      .slice(0, MAX_PLACES);
    return [
      { type: "show" },
      ...matches.map((conversation): SearchItem => ({ type: "place", conversation })),
      ...allHits.slice(0, MAX_INLINE_HITS).map((hit): SearchItem => ({ type: "hit", hit })),
    ];
  }, [query, workspaceId, conversations, recentPlaces, allHits]);

  return { items, tokens };
}
