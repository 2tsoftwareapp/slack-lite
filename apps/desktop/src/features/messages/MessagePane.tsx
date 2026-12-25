import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowDown, Loader2, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { MessageHeader } from "./MessageHeader";
import { MessageItem } from "./MessageItem";
import { MessageComposer } from "./MessageComposer";
import { ChannelDetailsPanel } from "./ChannelDetailsPanel";

const GROUP_WINDOW_SECS = 300;

export function MessagePane() {
  const {
    workspaces,
    activeWorkspaceId,
    conversations,
    activeChannelId,
    messages,
    messagesHasMore,
    messagesFromCache,
    loadingMessages,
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
          <div className="flex items-center justify-between border-b border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[var(--sl-danger-text)]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {messageError.message}
                {messageError.hint ? ` — ${messageError.hint}` : ""}
              </span>
            </div>
            {(messageError.code === "session_expired" ||
              messageError.code === "dbsc_cookie_invalid") && (
              <button
                type="button"
                onClick={() => setActivePanel("import")}
                className="shrink-0 rounded bg-[var(--sl-accent)] px-2.5 py-1 font-semibold text-[var(--sl-accent-fg)]"
              >
                Re-import / Sign in
              </button>
            )}
          </div>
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
          fromCache={messagesFromCache}
          loading={loadingMessages}
          detailsOpen={detailsOpen}
          onToggleDetails={() => setDetailsOpen((v) => !v)}
          onSync={() => void selectChannel(channel.id, true)}
        />

        {messageError && (
          <div className="flex items-center justify-between border-b border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[var(--sl-danger-text)]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {messageError.message}
                {messageError.hint ? ` — ${messageError.hint}` : ""}
              </span>
            </div>
            {messageError.code === "session_expired" && (
              <button
                type="button"
                onClick={() => setActivePanel("import")}
                className="shrink-0 rounded bg-[var(--sl-accent)] px-2.5 py-1 font-semibold text-[var(--sl-accent-fg)]"
              >
                Re-import
              </button>
            )}
          </div>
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
                disabled={loadingMessages}
                className="rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
              >
                {loadingMessages ? "Loading older messages..." : "Load older messages"}
              </button>
            </div>
          )}

          {loadingMessages && messages.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading message history...
            </div>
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
