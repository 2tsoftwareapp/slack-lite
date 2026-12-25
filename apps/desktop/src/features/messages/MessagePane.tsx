import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate } from "@/components/ui";
import { tokenizeQuery } from "@/lib/searchHits";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { MessageHeader } from "./MessageHeader";
import { MessageErrorBanner } from "./MessageErrorBanner";
import { MessageItem } from "./MessageItem";
import { MessageComposer } from "./MessageComposer";
import { MessageSkeleton } from "./MessageSkeleton";
import { ChannelDetailsPanel } from "./ChannelDetailsPanel";

const GROUP_WINDOW_SECS = 300;

export function MessagePane() {
  const {
    workspaces,
    activeWorkspaceId,
    conversations,
    activeChannelId,
    messages,
    focusMessageTs,
    highlightedMessageTs,
    highlightQuery,
    clearFocusMessage,
    messagesCursor,
    messagesHasMore,
    messagesFromCache,
    messagesReq,
    loadMoreReq,
    sendingMessage,
    messageError,
    selectChannel,
    loadMoreMessages,
    sendMessage,
    editMessage,
    deleteMessage,
    addReaction,
    openThread,
    setActivePanel,
  } = useAppStore();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevChannelRef = useRef<string | null>(null);
  const prevLastTsRef = useRef<string | null>(null);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;
  const highlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);

  const scrollToBottom = (behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  useEffect(() => {
    setDetailsOpen(false);
  }, [activeChannelId]);

  // Auto-scroll to latest message on channel switch or when a newer message arrives at the tail.
  useEffect(() => {
    const lastTs = messages[messages.length - 1]?.ts ?? null;
    const channelChanged = prevChannelRef.current !== activeChannelId;
    const appendedNewer = lastTs !== null && lastTs !== prevLastTsRef.current;

    if (messages.length > 0 && (channelChanged || appendedNewer)) {
      scrollToBottom(channelChanged ? "auto" : "smooth");
      setShowScrollBottom(false);
    }

    prevChannelRef.current = activeChannelId;
    prevLastTsRef.current = lastTs;
  }, [activeChannelId, messages]);

  // Jump to a message chosen from search results once it is rendered.
  useEffect(() => {
    if (!focusMessageTs || messagesReq.status === "loading") return;
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-ts="${focusMessageTs}"]`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    clearFocusMessage();
  }, [focusMessageTs, messages, messagesReq.status, clearFocusMessage]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 240);
  };

  if (!channel) {
    return (
      <main className="flex flex-1 flex-col bg-[var(--sl-canvas-bg)]">
        {messageError && (
          <MessageErrorBanner error={messageError} onReimport={() => setActivePanel("import")} />
        )}
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <MessageSquare className="mb-3 h-8 w-8 text-[var(--sl-text-muted)]" />
          <p className="text-sm font-semibold text-[var(--sl-text-primary)]">
            Select a channel or direct message
          </p>
          <p className="mt-1 text-xs text-[var(--sl-text-muted)]">
            Messages are cached locally in SQLite and refreshed on demand.
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 overflow-hidden">
      <main className="relative flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
        <MessageHeader
          channel={channel}
          status={messagesReq.status}
          fromCache={messagesFromCache}
          detailsOpen={detailsOpen}
          onToggleDetails={() => setDetailsOpen((v) => !v)}
          onSync={() => void selectChannel(channel.id, true)}
        />

        {messagesReq.status === "loading" && (
          <div className="h-0.5 w-full overflow-hidden bg-[var(--sl-canvas-border)]">
            <div className="h-full w-1/2 animate-pulse bg-[var(--sl-link)]" />
          </div>
        )}

        {messageError && (
          <MessageErrorBanner
            error={messageError}
            onReimport={() => setActivePanel("import")}
            onRetry={() => void selectChannel(channel.id, true)}
          />
        )}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto py-3"
        >
          {messagesHasMore && (
            <div className="mb-3 flex justify-center">
              <button
                type="button"
                onClick={() => void loadMoreMessages()}
                disabled={loadMoreReq.status === "loading"}
                className="rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
              >
                {loadMoreReq.status === "loading"
                  ? "Loading older messages..."
                  : messagesCursor?.startsWith("local:")
                    ? "Load older archived messages (local DB)"
                    : "Load older messages"}
              </button>
            </div>
          )}

          {messagesReq.status === "loading" && messages.length === 0 ? (
            <MessageSkeleton channelName={formatConversationName(channel)} />
          ) : messages.length === 0 ? (
            <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
              No messages returned for this channel yet. Click <strong>Sync</strong> to fetch from
              Slack.
            </div>
          ) : (
            <div>
              {messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : null;
                const prevDate = prev ? formatSlackDate(prev.ts) : null;
                const currDate = formatSlackDate(msg.ts);
                const dateDivider = currDate && currDate !== prevDate ? currDate : null;
                const sameAuthor =
                  !dateDivider &&
                  Boolean(prev?.userId && msg.userId && prev.userId === msg.userId);
                const withinWindow =
                  sameAuthor &&
                  prev !== null &&
                  msg.createdAt - prev.createdAt <= GROUP_WINDOW_SECS;

                return (
                  <MessageItem
                    key={msg.ts}
                    message={msg}
                    compact={withinWindow}
                    isOwn={Boolean(msg.userId && msg.userId === activeWorkspace?.userId)}
                    focused={msg.ts === highlightedMessageTs}
                    highlightTokens={highlightTokens}
                    dateDivider={dateDivider}
                    onAddReaction={(ts, name) => void addReaction(ts, name)}
                    onOpenThread={(ts) => void openThread(ts)}
                    onEdit={(ts, text) => editMessage(ts, text)}
                    onDelete={(ts) => void deleteMessage(ts)}
                  />
                );
              })}
            </div>
          )}
        </div>

        {showScrollBottom && (
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="absolute right-6 bottom-24 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--sl-text-primary)] shadow-md hover:border-[var(--sl-link)]"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Jump to latest
          </button>
        )}

        <MessageComposer
          placeholder={
            channel.conversationType === "im" || channel.conversationType === "mpim"
              ? `Message ${formatConversationName(channel)}`
              : `Message #${channel.name}`
          }
          sending={sendingMessage}
          onSend={(text) => sendMessage(text)}
        />
      </main>

      {detailsOpen && (
        <ChannelDetailsPanel
          channel={channel}
          messageCount={messages.length}
          onSync={() => void selectChannel(channel.id, true)}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </div>
  );
}
