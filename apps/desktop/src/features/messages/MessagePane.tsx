import { AlertTriangle, Loader2, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate } from "@/components/ui";
import { MessageHeader } from "./MessageHeader";
import { MessageItem } from "./MessageItem";
import { MessageComposer } from "./MessageComposer";
import { formatConversationName } from "@/features/channels/formatConversationName";

const GROUP_WINDOW_SECS = 300;

export function MessagePane() {
  const {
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
    deleteMessage,
    addReaction,
    openThread,
    setActivePanel,
  } = useAppStore();

  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;

  if (!channel) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-[var(--sl-canvas-bg)] px-6 text-center">
        <MessageSquare className="mb-3 h-8 w-8 text-[var(--sl-text-muted)]" />
        <p className="text-sm font-semibold text-[var(--sl-text-primary)]">
          Select a channel or direct message
        </p>
        <p className="mt-1 text-xs text-[var(--sl-text-muted)]">
          Messages are cached locally in SQLite and refreshed on demand.
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <MessageHeader
        channel={channel}
        fromCache={messagesFromCache}
        loading={loadingMessages}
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

      <div className="flex-1 overflow-y-auto py-3">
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
                sameAuthor && prev !== null && msg.createdAt - prev.createdAt <= GROUP_WINDOW_SECS;

              return (
                <MessageItem
                  key={msg.ts}
                  message={msg}
                  compact={withinWindow}
                  dateDivider={dateDivider}
                  onAddReaction={(ts, name) => void addReaction(ts, name)}
                  onOpenThread={(ts) => void openThread(ts)}
                  onDelete={(ts) => void deleteMessage(ts)}
                />
              );
            })}
          </div>
        )}
      </div>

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
  );
}
