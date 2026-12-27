import { useEffect, useMemo, useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { tokenizeQuery } from "@/lib/searchHits";
import type { Message } from "@/types";
import { findChannelMatches, stepMatchIndex } from "./channelFind";

interface FindState {
  open: boolean;
  query: string;
  matchIndex: number;
  focusTs: string | null;
  focusNonce: number;
}

const INITIAL_FIND: FindState = {
  open: false,
  query: "",
  matchIndex: -1,
  focusTs: null,
  focusNonce: 0,
};

/** Manages in-channel Find (`Cmd/Ctrl+F`) state, match navigation, and highlight tokens. */
export function useChannelFind(
  channelId: string | null,
  messages: Message[],
  onOpen?: () => void,
) {
  const [state, setState] = useState<FindState>(INITIAL_FIND);

  useEffect(() => {
    setState(INITIAL_FIND);
  }, [channelId]);

  useKeyListener(
    {
      key: "f",
      mod: true,
      shift: false,
      allowInInput: true,
      handler: () => {
        if (document.querySelector('[role="dialog"]')) return;
        onOpen?.();
        setState((prev) => ({
          ...prev,
          open: true,
          focusNonce: prev.focusNonce + 1,
        }));
      },
    },
    { enabled: Boolean(channelId) },
  );

  const matches = useMemo(
    () => (state.open ? findChannelMatches(messages, state.query) : []),
    [state.open, state.query, messages],
  );

  const clampedIndex =
    matches.length === 0
      ? -1
      : state.matchIndex >= 0 && state.matchIndex < matches.length
        ? state.matchIndex
        : matches.length - 1;

  const activeMatchTs = clampedIndex >= 0 ? matches[clampedIndex] : null;
  const findTokens = useMemo(
    () => (state.open ? tokenizeQuery(state.query) : []),
    [state.open, state.query],
  );

  const setQuery = (query: string) => {
    const nextMatches = findChannelMatches(messages, query);
    const nextIdx = nextMatches.length > 0 ? nextMatches.length - 1 : -1;
    setState((prev) => ({
      ...prev,
      query,
      matchIndex: nextIdx,
      focusTs: nextIdx >= 0 ? nextMatches[nextIdx] : null,
    }));
  };

  const step = (delta: 1 | -1) => {
    if (matches.length === 0) return;
    const nextIdx = stepMatchIndex(clampedIndex, matches.length, delta);
    setState((prev) => ({
      ...prev,
      matchIndex: nextIdx,
      focusTs: nextIdx >= 0 ? matches[nextIdx] : null,
    }));
  };

  const clearFocus = () => setState((prev) => ({ ...prev, focusTs: null }));
  const close = () => setState(INITIAL_FIND);

  return {
    open: state.open,
    query: state.query,
    matchIndex: clampedIndex,
    totalMatches: matches.length,
    focusNonce: state.focusNonce,
    activeMatchTs,
    focusTs: state.focusTs,
    findTokens,
    setQuery,
    step,
    clearFocus,
    close,
  };
}
