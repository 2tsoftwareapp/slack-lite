import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Loader2 } from "lucide-react";
import { formatSlackDate } from "@/components/ui";
import type { Message } from "@/types";
import { MessageItem } from "./MessageItem";
import type { DateJumpOption } from "./MessageDateDivider";

const GROUP_WINDOW_SECS = 300;

interface MessageListProps {
  channelId: string;
  messages: Message[];
  messagesHasMore: boolean;
  messagesHasNewer: boolean;
  messagesCursor: string | null;
  loadingMore: boolean;
  ownUserId: string | null;
  focusMessageTs: string | null;
  highlightedMessageTs: string | null;
  highlightTokens: string[];
  onClearFocus: () => void;
  onLoadMore: () => void;
  onDistanceFromBottomChange: (farFromBottom: boolean) => void;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread: (ts: string) => void;
  onForward: (message: Message) => void;
  onPin: (ts: string) => void;
  onEdit: (ts: string, text: string) => Promise<boolean>;
  onDelete: (ts: string) => void;
  scrollToBottomRef: React.MutableRefObject<(() => void) | null>;
}

/**
 * Virtualized Slack message list using `@tanstack/react-virtual`.
 * Renders only visible messages so 1,000+ message channels stay 60fps and
 * jump-to-message from search lands directly on the target index in one frame.
 */
export function MessageList({
  channelId,
  messages,
  messagesHasMore,
  messagesHasNewer,
  messagesCursor,
  loadingMore,
  ownUserId,
  focusMessageTs,
  highlightedMessageTs,
  highlightTokens,
  onClearFocus,
  onLoadMore,
  onDistanceFromBottomChange,
  onAddReaction,
  onOpenThread,
  onForward,
  onPin,
  onEdit,
  onDelete,
  scrollToBottomRef,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevChannelRef = useRef<string | null>(null);
  const prevFirstTsRef = useRef<string | null>(null);
  const prevLastTsRef = useRef<string | null>(null);
  const prevLengthRef = useRef<number>(0);
  const autoLoadArmedRef = useRef(false);
  const lastAutoLoadKeyRef = useRef<string | null>(null);

  // Arm auto-load once per channel switch after initial scroll-to-bottom settles
  // (kept in its own effect so subsequent `messages` updates never cancel the timer).
  useEffect(() => {
    autoLoadArmedRef.current = false;
    lastAutoLoadKeyRef.current = null;
    const timer = window.setTimeout(() => {
      autoLoadArmedRef.current = true;
    }, 200);
    return () => window.clearTimeout(timer);
  }, [channelId]);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 72,
    overscan: 10,
    getItemKey: (index) => messages[index]?.ts ?? index,
  });

  useEffect(() => {
    scrollToBottomRef.current = () => {
      if (messages.length > 0) {
        virtualizer.scrollToIndex(messages.length - 1, { align: "end", behavior: "smooth" });
      }
    };
  }, [messages.length, scrollToBottomRef, virtualizer]);

  // 1. Instant jump to a focused search message without bouncing to the bottom first.
  useLayoutEffect(() => {
    if (!focusMessageTs || messages.length === 0) return;
    const idx = messages.findIndex((m) => m.ts === focusMessageTs);
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: "center", behavior: "auto" });
      onClearFocus();
    }
  }, [focusMessageTs, messages, onClearFocus, virtualizer]);

  // 2. Auto-scroll to bottom on normal channel switch / new tail message, and keep anchor on prepend.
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

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    onDistanceFromBottomChange(distance > 260);

    if (el.scrollTop < 160 && el.scrollHeight > el.clientHeight) {
      maybeLoadOlder();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el || e.deltaY >= 0) return;
    if (el.scrollTop <= 2) {
      maybeLoadOlder();
    }
  };

  const dateOptions = useMemo<DateJumpOption[]>(() => {
    const seen = new Set<string>();
    const opts: DateJumpOption[] = [];
    for (const msg of messages) {
      const label = formatSlackDate(msg.ts);
      if (label && !seen.has(label)) {
        seen.add(label);
        opts.push({ label, ts: msg.ts });
      }
    }
    return opts;
  }, [messages]);

  const handleJumpToTs = (ts: string) => {
    const idx = messages.findIndex((m) => m.ts === ts);
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: "start", behavior: "smooth" });
    }
  };

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      onWheel={handleWheel}
      className="flex-1 overflow-y-auto py-3"
    >
      {messagesHasMore && (
        <div className="mb-2 flex justify-center py-1">
          {loadingMore ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--sl-link)]" />
              Loading older messages...
            </span>
          ) : (
            <button
              type="button"
              onClick={onLoadMore}
              className="rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-0.5 text-[11px] font-medium text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              {messagesCursor?.startsWith("local:")
                ? "Scroll up for older archived messages"
                : "Scroll up for older messages"}
            </button>
          )}
        </div>
      )}

      <div
        className="relative w-full"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualItems.map((vRow) => {
          const idx = vRow.index;
          const msg = messages[idx];
          const prev = idx > 0 ? messages[idx - 1] : null;
          const prevDate = prev ? formatSlackDate(prev.ts) : null;
          const currDate = formatSlackDate(msg.ts);
          const dateDivider = currDate && currDate !== prevDate ? currDate : null;
          const sameAuthor =
            !dateDivider && Boolean(prev?.userId && msg.userId && prev.userId === msg.userId);
          const withinWindow =
            sameAuthor && prev !== null && msg.createdAt - prev.createdAt <= GROUP_WINDOW_SECS;

          return (
            <div
              key={vRow.key}
              data-index={idx}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full"
              style={{ transform: `translateY(${vRow.start}px)` }}
            >
              <MessageItem
                message={msg}
                compact={withinWindow}
                isOwn={Boolean(msg.userId && msg.userId === ownUserId)}
                ownUserId={ownUserId}
                focused={msg.ts === highlightedMessageTs}
                highlightTokens={highlightTokens}
                dateDivider={dateDivider}
                dateOptions={dateOptions}
                onJumpToTs={handleJumpToTs}
                onAddReaction={onAddReaction}
                onOpenThread={onOpenThread}
                onForward={onForward}
                onPin={onPin}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
