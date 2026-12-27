import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { queryKeys } from "@/lib/queryClient";
import { normalizeText, type SearchHit } from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";
import { getModifierSuggestions, type ModifierSuggestion } from "./modifierAutocomplete";
import { parseSearchQuery, type SearchModifier } from "./searchModifiers";
import { useSearchHits } from "./useSearchHits";

export type SearchItem =
  | { type: "modifier"; suggestion: ModifierSuggestion }
  | { type: "show" }
  | { type: "place"; conversation: Conversation }
  | { type: "hit"; hit: SearchHit };

const MAX_PLACES = 5;
const MAX_INLINE_HITS = 5;

/** Flat, keyboard-navigable item list for the inline quick-find dropdown. */
export function useSearchItems(): {
  items: SearchItem[];
  tokens: string[];
  modifiers: SearchModifier[];
} {
  const query = useAppStore((s) => s.searchQuery);
  const workspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const recentPlaces = useAppStore((s) => s.recentPlaces);
  const { allHits, tokens } = useSearchHits();

  const usersQuery = useQuery({
    queryKey: queryKeys.workspaceUsers(workspaceId ?? ""),
    queryFn: () => tauriApi.listWorkspaceUsers(workspaceId!),
    enabled: Boolean(workspaceId),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const { modifiers, freeText } = useMemo(() => parseSearchQuery(query), [query]);

  const modifierSuggestions = useMemo(
    () => getModifierSuggestions(query, conversations, usersQuery.data ?? []),
    [query, conversations, usersQuery.data],
  );

  const items = useMemo<SearchItem[]>(() => {
    const modItems: SearchItem[] = modifierSuggestions.map((suggestion) => ({
      type: "modifier",
      suggestion,
    }));

    // When actively typing a modifier value (e.g. `from:bo`, `in:alp`, `has:`), prioritize autocomplete.
    if (modItems.length > 0 && modifierSuggestions[0].kind === "value") {
      return [...modItems, { type: "show" }];
    }

    const trimmed = query.trim();
    if (!trimmed) {
      const byId = new Map(conversations.map((c) => [c.id, c]));
      const recent = (workspaceId ? (recentPlaces[workspaceId] ?? []) : [])
        .map((id) => byId.get(id))
        .filter((c): c is Conversation => Boolean(c));
      const places = recent.length > 0 ? recent : conversations;
      return places.slice(0, MAX_PLACES).map((conversation) => ({ type: "place", conversation }));
    }

    const needle = normalizeText(freeText || trimmed);
    const matches = freeText
      ? conversations
          .filter((c) => normalizeText(formatConversationName(c)).includes(needle))
          .slice(0, MAX_PLACES)
      : [];

    return [
      { type: "show" },
      ...modItems,
      ...matches.map((conversation): SearchItem => ({ type: "place", conversation })),
      ...allHits.slice(0, MAX_INLINE_HITS).map((hit): SearchItem => ({ type: "hit", hit })),
    ];
  }, [query, freeText, workspaceId, conversations, recentPlaces, allHits, modifierSuggestions]);

  return { items, tokens, modifiers };
}
