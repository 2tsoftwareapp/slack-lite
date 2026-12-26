import { useEffect, useLayoutEffect, useRef } from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import type { Message } from "@/types";

interface UseMessageScrollOptions {
  channelId: string;
  messages: Message[];
  messagesHasMore: boolean;
  messagesHasNewer: boolean;
  messagesCursor: string | null;
  loadingMore: boolean;
  focusMessageTs: string | null;
  highlightedMessageTs: string | null;
  virtualizer: Virtualizer<HTMLDivElement, Element>;
  scrollToBottomRef: React.MutableRefObject<(() => void) | null>;
  onClearFocus: () => void;
  onLoadMore: () => void;
  onDistanceFromBottomChange: (farFromBottom: boolean) => void;
}

/**
 * Coordinates virtualized scroll behavior: focus-jump, auto-scroll on new tail messages,
 * prepend anchor preservation, and armed scroll-to-top pagination.
 */
export function useMessageScroll({
  channelId,
  messages,
  messagesHasMore,
  messagesHasNewer,
  messagesCursor,
  loadingMore,
  focusMessageTs,
  highlightedMessageTs,
  virtualizer,
  scrollToBottomRef,
  onClearFocus,
  onLoadMore,
  onDistanceFromBottomChange,
}: UseMessageScrollOptions) {
  const prevChannelRef = useRef<string | null>(null);
  const prevFirstTsRef = useRef<string | null>(null);
  const prevLastTsRef = useRef<string | null>(null);
  const prevLengthRef = useRef<number>(0);
  const autoLoadArmedRef = useRef(false);
  const lastAutoLoadKeyRef = useRef<string | null>(null);

  useEffect(() => {
    autoLoadArmedRef.current = false;
    lastAutoLoadKeyRef.current = null;
    const timer = window.setTimeout(() => {
      autoLoadArmedRef.current = true;
    }, 200);
    return () => window.clearTimeout(timer);
  }, [channelId]);

  useEffect(() => {
    scrollToBottomRef.current = () => {
      if (messages.length > 0) {
        virtualizer.scrollToIndex(messages.length - 1, { align: "end", behavior: "smooth" });
      }
    };
  }, [messages.length, scrollToBottomRef, virtualizer]);

  useLayoutEffect(() => {
    if (!focusMessageTs || messages.length === 0) return;
    const idx = messages.findIndex((m) => m.ts === focusMessageTs);
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: "center", behavior: "auto" });
      onClearFocus();
    }
  }, [focusMessageTs, messages, onClearFocus, virtualizer]);

  useLayoutEffect(() => {
    const firstTs = messages[0]?.ts ?? null;
    const lastTs = messages[messages.length - 1]?.ts ?? null;
    const channelChanged = prevChannelRef.current !== channelId;
    const prependedOlder =
      !channelChanged &&
      prevFirstTsRef.current !== null &&
      firstTs !== prevFirstTsRef.current &&
      lastTs === prevLastTsRef.current &&
      messages.length > prevLengthRef.current;
    const appendedNewer =
      !channelChanged && lastTs !== null && lastTs !== prevLastTsRef.current && !messagesHasNewer;

    if (messages.length > 0 && !focusMessageTs && !highlightedMessageTs) {
      if ((channelChanged && !messagesHasNewer) || appendedNewer) {
        virtualizer.scrollToIndex(messages.length - 1, { align: "end", behavior: "auto" });
        onDistanceFromBottomChange(false);
      } else if (prependedOlder) {
        const added = messages.length - prevLengthRef.current;
        virtualizer.scrollToIndex(added, { align: "start", behavior: "auto" });
      }
    }

    prevChannelRef.current = channelId;
    prevFirstTsRef.current = firstTs;
    prevLastTsRef.current = lastTs;
    prevLengthRef.current = messages.length;
  }, [
    channelId,
    focusMessageTs,
    highlightedMessageTs,
    messages,
    messagesHasNewer,
    onDistanceFromBottomChange,
    virtualizer,
  ]);

  const maybeLoadOlder = () => {
    if (!autoLoadArmedRef.current || !messagesHasMore || loadingMore) return;
    const loadKey = `${channelId}:${messagesCursor ?? "__initial__"}:${messages.length}`;
    if (lastAutoLoadKeyRef.current !== loadKey) {
      lastAutoLoadKeyRef.current = loadKey;
      onLoadMore();
    }
  };

  return { maybeLoadOlder };
}
