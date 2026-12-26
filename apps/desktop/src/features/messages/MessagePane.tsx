import { Activity, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, History, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { tokenizeQuery } from "@/lib/searchHits";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { tauriApi } from "@/services/tauri";
import type { Message } from "@/types";
import { MessageHeader } from "./MessageHeader";
import { ChannelSubTabs, type ChannelSubTab } from "./ChannelSubTabs";
import { ChannelSubTabViews } from "./ChannelSubTabViews";
import { MessageErrorBanner } from "./MessageErrorBanner";
import { MessageList } from "./MessageList";
import { MessageComposer } from "./MessageComposer";
import { MessageSkeleton } from "./MessageSkeleton";
import { ChannelDetailsPanel } from "./ChannelDetailsPanel";
import { ForwardMessageDialog } from "./ForwardMessageDialog";
import { OutboxQueueBar } from "./OutboxQueueBar";
import { TypingIndicatorBar } from "./TypingIndicatorBar";
import { FileDropOverlay } from "./ComposerAttachmentTray";
import { useChannelDndNotice } from "./useChannelDndNotice";
import { useFileDropZone } from "./useFileDropZone";

export function MessagePane() {
  const {
    workspaces, activeWorkspaceId, conversations, activeChannelId, messages,
    focusMessageTs, highlightedMessageTs, highlightQuery, clearFocusMessage,
    messagesCursor, messagesHasMore, messagesHasNewer, messagesReq, loadMoreReq,
    sendingMessage, drafts, messageError, selectChannel, loadMoreMessages,
    sendMessage, saveDraft, editMessage, deleteMessage, addReaction, openThread,
    openSearchHit, typeSearch, setSearchInlineOpen, setActivePanel, loadCustomEmojis,
  } = useAppStore();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [subTab, setSubTab] = useState<ChannelSubTab>("messages");
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [forwardingMsg, setForwardingMsg] = useState<Message | null>(null);
  const scrollToBottomRef = useRef<(() => void) | null>(null);
  const attachFilesRef = useRef<((files: File[]) => void) | null>(null);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;
  const highlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);
  const dndNotice = useChannelDndNotice(activeWorkspaceId, channel);
  const { draggingFiles, dragHandlers } = useFileDropZone(Boolean(channel && activeWorkspaceId), (files) => {
    setSubTab("messages");
    attachFilesRef.current?.(files);
  });

  useEffect(() => {
    if (activeWorkspaceId) void loadCustomEmojis(activeWorkspaceId);
  }, [activeWorkspaceId, loadCustomEmojis]);

  useEffect(() => {
    setDetailsOpen(false);
    setSubTab("messages");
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

  const handlePin = async (ts: string) => {
    if (!activeWorkspaceId) return;
    try {
      await tauriApi.addPin(activeWorkspaceId, channel.id, ts);
    } catch {
      // Best-effort pin.
    }
  };

  return (
    <div className="flex min-w-0 flex-1 overflow-hidden">
      <main
        {...dragHandlers}
        className="relative flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]"
      >
        {draggingFiles && <FileDropOverlay targetLabel={formatConversationName(channel)} />}
        <MessageHeader
          channel={channel}
          status={messagesReq.status}
          detailsOpen={detailsOpen}
          onToggleDetails={() => setDetailsOpen((v) => !v)}
          onSync={() => void selectChannel(channel.id, true)}
          onSearchInChannel={() => {
            const prefix =
              channel.conversationType === "im"
                ? `in:@${formatConversationName(channel)} `
                : `in:#${channel.name} `;
            typeSearch(prefix);
            setSearchInlineOpen(true);
          }}
        />

        <ChannelSubTabs activeTab={subTab} onSelect={setSubTab} />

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

        {subTab !== "messages" && activeWorkspaceId && (
          <ChannelSubTabViews
            workspaceId={activeWorkspaceId}
            channelId={channel.id}
            activeTab={subTab}
            onJumpToMessage={(ts) => {
              setSubTab("messages");
              void openSearchHit(channel.id, ts);
            }}
          />
        )}
        <Activity mode={subTab === "messages" ? "visible" : "hidden"}>
          <div className="relative flex min-h-0 flex-1 flex-col">
            {messagesReq.status === "loading" && messages.length === 0 ? (
              <div className="flex-1 overflow-y-auto py-3">
                <MessageSkeleton channelName={formatConversationName(channel)} />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-16 text-center text-xs text-[var(--sl-text-muted)]">
                No messages returned for this channel yet. Click{" "}
                <strong className="mx-1">Sync</strong> to fetch from Slack.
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
                onForward={(msg) => setForwardingMsg(msg)}
                onPin={(ts) => void handlePin(ts)}
                onEdit={(ts, text) => editMessage(ts, text)}
                onDelete={(ts) => void deleteMessage(ts)}
                scrollToBottomRef={scrollToBottomRef}
              />
            )}

            {messagesHasNewer ? (
              <div className="absolute right-6 bottom-28 z-20">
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
                  className="absolute right-6 bottom-28 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-text-primary)] shadow-md hover:border-[var(--sl-link)]"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  Jump to latest
                </button>
              )
            )}

            {activeWorkspaceId && <OutboxQueueBar workspaceId={activeWorkspaceId} channelId={channel.id} />}
            <TypingIndicatorBar channelId={channel.id} />

            <MessageComposer
              workspaceId={activeWorkspaceId}
              channelId={channel.id}
              initialDraft={drafts[channel.id] ?? ""}
              placeholder={
                channel.conversationType === "im" || channel.conversationType === "mpim"
                  ? `Message ${formatConversationName(channel)}`
                  : `Message #${channel.name}`
              }
              sending={sendingMessage}
              dndNotice={dndNotice}
              onDraftChange={(text) => void saveDraft(channel.id, text)}
              onSend={(text) => sendMessage(text)}
              onFileUploaded={() => void selectChannel(channel.id, true)}
              attachFilesRef={attachFilesRef}
            />
          </div>
        </Activity>
      </main>

      <Activity mode={detailsOpen ? "visible" : "hidden"}>
        <ChannelDetailsPanel
          channel={channel}
          messageCount={messages.length}
          onSync={() => void selectChannel(channel.id, true)}
          onClose={() => setDetailsOpen(false)}
        />
      </Activity>

      {forwardingMsg && (
        <ForwardMessageDialog
          message={forwardingMsg}
          sourceChannelName={formatConversationName(channel)}
          onClose={() => setForwardingMsg(null)}
        />
      )}
    </div>
  );
}
