import { type RefObject, useMemo, useRef } from "react";
import { findLastEditableMessageTs } from "@/lib/keyboard/powerShortcuts";
import { queryClient, queryKeys } from "@/lib/queryClient";
import { tokenizeQuery } from "@/lib/searchHits";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation, Message } from "@/types";
import { ChannelFindBar } from "./ChannelFindBar";
import { MessageComposer } from "./MessageComposer";
import { MessageList } from "./MessageList";
import { MessageJumpButton } from "./MessagePaneOverlays";
import { MessageSkeleton } from "./MessageSkeleton";
import { OutboxQueueBar } from "./OutboxQueueBar";
import { TypingIndicatorBar } from "./TypingIndicatorBar";
import { useChannelComposerDraft } from "./useChannelComposerDraft";
import type { useChannelFind } from "./useChannelFind";

interface MessageTimelineProps {
  channel: Conversation;
  channelLabel: string;
  searchPrefix: string;
  channelFind: ReturnType<typeof useChannelFind>;
  dndNotice: string | null;
  showScrollBottom: boolean;
  onDistanceFromBottomChange: (showScrollBottom: boolean) => void;
  onForward: (message: Message) => void;
  onSync: () => void;
  attachFilesRef: RefObject<((files: File[]) => void) | null>;
}

export function MessageTimeline({
  channel,
  channelLabel,
  searchPrefix,
  channelFind,
  dndNotice,
  showScrollBottom,
  onDistanceFromBottomChange,
  onForward,
  onSync,
  attachFilesRef,
}: MessageTimelineProps) {
  const {
    workspaces,
    activeWorkspaceId,
    messages,
    focusMessageTs,
    highlightedMessageTs,
    highlightQuery,
    clearFocusMessage,
    messagesCursor,
    messagesHasMore,
    messagesHasNewer,
    messagesReq,
    loadMoreReq,
    sendingMessage,
    loadMoreMessages,
    sendMessage,
    editMessage,
    requestEditMessage,
    deleteMessage,
    addReaction,
    openThread,
    typeSearch,
  } = useAppStore();
  const timelineRef = useRef<HTMLDivElement>(null);
  const scrollToBottomRef = useRef<(() => void) | null>(null);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const draft = useChannelComposerDraft(activeWorkspaceId, channel.id);
  const lastEditableTs = findLastEditableMessageTs(messages, activeWorkspace?.userId);
  const storeHighlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);
  const effectiveHighlightTokens =
    channelFind.open && channelFind.findTokens.length > 0
      ? channelFind.findTokens
      : storeHighlightTokens;
  const effectiveHighlightedTs =
    channelFind.open && channelFind.query.trim() ? channelFind.activeMatchTs : highlightedMessageTs;
  const effectiveFocusTs = channelFind.open ? channelFind.focusTs : focusMessageTs;

  const editLastMessage = () => {
    if (
      !lastEditableTs ||
      !timelineRef.current?.querySelector(`[data-ts="${CSS.escape(lastEditableTs)}"]`)
    ) {
      return false;
    }
    requestEditMessage(lastEditableTs);
    return true;
  };

  const handlePin = async (ts: string) => {
    if (!activeWorkspaceId) return;
    try {
      await tauriApi.addPin(activeWorkspaceId, channel.id, ts);
    } catch {
      // Best-effort pin.
      return;
    }
    await queryClient.invalidateQueries({
      queryKey: queryKeys.channelPins(activeWorkspaceId, channel.id),
    });
  };

  return (
    <div ref={timelineRef} className="relative flex min-h-0 flex-1 flex-col">
      {channelFind.open && (
        <ChannelFindBar
          channelLabel={channelLabel}
          query={channelFind.query}
          matchIndex={channelFind.matchIndex}
          totalMatches={channelFind.totalMatches}
          focusNonce={channelFind.focusNonce}
          onQueryChange={channelFind.setQuery}
          onStep={channelFind.step}
          onPromoteGlobal={() => {
            const q = `${searchPrefix} ${channelFind.query.trim()}`.trim();
            channelFind.close();
            typeSearch(q);
            useAppStore.getState().showSearchResults();
          }}
          onClose={channelFind.close}
        />
      )}
      {messagesReq.status === "loading" && messages.length === 0 ? (
        <div className="flex-1 overflow-y-auto py-3">
          <MessageSkeleton channelName={channelLabel} />
        </div>
      ) : messages.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-16 text-center text-xs text-[var(--sl-text-muted)]">
          No messages returned for this channel yet. Click <strong className="mx-1">Sync</strong> to
          fetch from Slack.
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
          focusMessageTs={effectiveFocusTs}
          highlightedMessageTs={effectiveHighlightedTs}
          highlightTokens={effectiveHighlightTokens}
          onClearFocus={channelFind.open ? channelFind.clearFocus : clearFocusMessage}
          onLoadMore={() => void loadMoreMessages()}
          onDistanceFromBottomChange={onDistanceFromBottomChange}
          onAddReaction={(ts, name) => void addReaction(ts, name)}
          onOpenThread={(ts) => void openThread(ts)}
          onForward={onForward}
          onPin={(ts) => void handlePin(ts)}
          onEdit={(ts, text) => editMessage(ts, text)}
          onDelete={(ts) => void deleteMessage(ts)}
          scrollToBottomRef={scrollToBottomRef}
        />
      )}

      <MessageJumpButton
        hasNewer={messagesHasNewer}
        showScrollBottom={showScrollBottom}
        onReloadLatest={onSync}
        onScrollBottom={() => scrollToBottomRef.current?.()}
      />

      {activeWorkspaceId && (
        <OutboxQueueBar workspaceId={activeWorkspaceId} channelId={channel.id} />
      )}
      <TypingIndicatorBar channelId={channel.id} />

      <MessageComposer
        key={JSON.stringify([activeWorkspaceId, channel.id])}
        workspaceId={activeWorkspaceId}
        channelId={channel.id}
        {...draft}
        placeholder={
          channel.conversationType === "im" || channel.conversationType === "mpim"
            ? `Message ${channelLabel}`
            : `Message #${channel.name}`
        }
        sending={sendingMessage}
        dndNotice={dndNotice}
        onEditLastMessage={lastEditableTs ? editLastMessage : undefined}
        onSend={sendMessage}
        onFileUploaded={onSync}
        attachFilesRef={attachFilesRef}
      />
    </div>
  );
}
