import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, History, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { tokenizeQuery } from "@/lib/searchHits";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { MessageHeader } from "./MessageHeader";
import { MessageErrorBanner } from "./MessageErrorBanner";
import { MessageList } from "./MessageList";
import { MessageComposer } from "./MessageComposer";
import { MessageSkeleton } from "./MessageSkeleton";
import { ChannelDetailsPanel } from "./ChannelDetailsPanel";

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
    messagesHasNewer,
    messagesFromCache,
    messagesReq,
    loadMoreReq,
    sendingMessage,
    drafts,
    messageError,
    selectChannel,
    loadMoreMessages,
    sendMessage,
    saveDraft,
    editMessage,
    deleteMessage,
    addReaction,
    openThread,
    setActivePanel,
  } = useAppStore();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const scrollToBottomRef = useRef<(() => void) | null>(null);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;
  const highlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);

  useEffect(() => {
    setDetailsOpen(false);
    setShowScrollBottom(false);
  }, [activeChannelId]);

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
            Messages sync live from Slack and archive permanently in local SQLite.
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

        {messagesReq.status === "loading" && messages.length === 0 ? (
          <div className="flex-1 overflow-y-auto py-3">
            <MessageSkeleton channelName={formatConversationName(channel)} />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No messages returned for this channel yet. Click <strong className="mx-1">Sync</strong>{" "}
            to fetch from Slack.
          </div>
        ) : (
          <MessageList
            channelId={channel.id}
            messages={messages}
            messagesHasMore={messagesHasMore}
            messagesHasNewer={messagesHasNewer}
            messagesCursor={messagesCursor}
            loadingMore={loadMoreReq.status === "loading"}
            ownUserId={activeWorkspace?.userId ?? null}
            focusMessageTs={focusMessageTs}
            highlightedMessageTs={highlightedMessageTs}
            highlightTokens={highlightTokens}
            onClearFocus={clearFocusMessage}
            onLoadMore={() => void loadMoreMessages()}
            onDistanceFromBottomChange={setShowScrollBottom}
            onAddReaction={(ts, name) => void addReaction(ts, name)}
            onOpenThread={(ts) => void openThread(ts)}
            onEdit={(ts, text) => editMessage(ts, text)}
            onDelete={(ts) => void deleteMessage(ts)}
            scrollToBottomRef={scrollToBottomRef}
          />
        )}

        {messagesHasNewer ? (
          <div className="absolute right-6 bottom-24 z-20">
            <button
              type="button"
              onClick={() => void selectChannel(channel.id, true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-link)] bg-[var(--sl-canvas-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-text-primary)] shadow-md hover:bg-[var(--sl-canvas-hover)]"
            >
              <History className="h-3.5 w-3.5 text-[var(--sl-link)]" />
              Viewing older messages · Jump to latest
            </button>
          </div>
        ) : (
          showScrollBottom && (
            <button
              type="button"
              onClick={() => scrollToBottomRef.current?.()}
              className="absolute right-6 bottom-24 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--sl-text-primary)] shadow-md hover:border-[var(--sl-link)]"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Jump to latest
            </button>
          )
        )}

        <MessageComposer
          channelId={channel.id}
          initialDraft={drafts[channel.id] ?? ""}
          placeholder={
            channel.conversationType === "im" || channel.conversationType === "mpim"
              ? `Message ${formatConversationName(channel)}`
              : `Message #${channel.name}`
          }
          sending={sendingMessage}
          onDraftChange={(text) => void saveDraft(channel.id, text)}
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
