import { useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Loader2 } from "lucide-react";
import { formatSlackDate } from "@/components/ui";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";
import { MessageItem } from "./MessageItem";
import type { DateJumpOption } from "./MessageDateDivider";
import { useMessageScroll } from "./useMessageScroll";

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
  const unreadMarkerTs = useRealtimeStore((s) => s.unreadMarkerByChannel[channelId] ?? null);

  const handleMarkUnread = (ts: string, previousTs: string | null) => {
    const wsId = useAppStore.getState().activeWorkspaceId;
    if (!wsId) return;
    useRealtimeStore.getState().setUnreadMarker(channelId, ts);
    useAppStore.setState((s) => ({
      conversations: s.conversations.map((c) => (c.id === channelId ? { ...c, hasUnreads: true } : c)),
    }));
    void tauriApi.markChannelUnread(wsId, channelId, ts, previousTs).catch(() => {});
  };

  const handleClearUnread = () => {
    useRealtimeStore.getState().setUnreadMarker(channelId, null);
    void useAppStore.getState().markChannelRead(channelId);
  };

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 72,
    overscan: 10,
    getItemKey: (index) => messages[index]?.ts ?? index,
  });

  const { maybeLoadOlder } = useMessageScroll({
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
  });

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
                isUnreadStart={msg.ts === unreadMarkerTs}
                highlightTokens={highlightTokens}
                dateDivider={dateDivider}
                dateOptions={dateOptions}
                onJumpToTs={handleJumpToTs}
                onJumpToDate={(target) => void useAppStore.getState().jumpToDate(channelId, target)}
                onAddReaction={onAddReaction}
                onOpenThread={onOpenThread}
                onForward={onForward}
                onPin={onPin}
                onMarkUnread={(ts) => handleMarkUnread(ts, prev?.ts ?? null)}
                onClearUnread={handleClearUnread}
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
