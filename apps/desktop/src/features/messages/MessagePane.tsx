import { Activity, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { tokenizeQuery } from "@/lib/searchHits";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { tauriApi } from "@/services/tauri";
import type { Message } from "@/types";
import { MessageHeader } from "./MessageHeader";
import { AppHomeView } from "@/features/apps/AppHomeView";
import { ChannelCanvasTab } from "@/features/canvas/ChannelCanvasTab";
import { useChannelCanvases } from "@/features/canvas/useChannelCanvases";
import { ChannelListsTab } from "@/features/lists/ChannelListsTab";
import { WorkflowsModal } from "@/features/workflows/WorkflowsModal";
import { CatchupSummaryPanel } from "@/features/ai-catchup/CatchupSummaryPanel";
import { ChannelSubTabs, type ChannelSubTab } from "./ChannelSubTabs";
import { ChannelSubTabViews } from "./ChannelSubTabViews";
import { MessageErrorBanner } from "./MessageErrorBanner";
import { MessageList } from "./MessageList";
import { MessageComposer } from "./MessageComposer";
import { MessageSkeleton } from "./MessageSkeleton";
import { OutboxQueueBar } from "./OutboxQueueBar";
import { TypingIndicatorBar } from "./TypingIndicatorBar";
import { FileDropOverlay } from "./ComposerAttachmentTray";
import {
  MessageEmptyState,
  MessageJumpButton,
  MessagePaneSidePanels,
} from "./MessagePaneOverlays";
import { ChannelFindBar } from "./ChannelFindBar";
import { useChannelFind } from "./useChannelFind";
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

  const [paneUi, setPaneUi] = useState<{
    detailsOpen: boolean;
    exportOpen: boolean;
    workflowsOpen: boolean;
    catchupOpen: boolean;
    subTab: ChannelSubTab;
    activeCanvasId: string | null;
    showScrollBottom: boolean;
    forwardingMsg: Message | null;
  }>({
    detailsOpen: false,
    exportOpen: false,
    workflowsOpen: false,
    catchupOpen: false,
    subTab: "messages",
    activeCanvasId: null,
    showScrollBottom: false,
    forwardingMsg: null,
  });
  const scrollToBottomRef = useRef<(() => void) | null>(null);
  const attachFilesRef = useRef<((files: File[]) => void) | null>(null);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;
  const canvasesQuery = useChannelCanvases(activeWorkspaceId, channel?.id ?? null);
  const channelCanvases = canvasesQuery.data ?? [];
  const channelFind = useChannelFind(activeChannelId, messages, () =>
    setPaneUi((p) => ({ ...p, subTab: "messages" })),
  );
  const storeHighlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);
  const effectiveHighlightTokens =
    channelFind.open && channelFind.findTokens.length > 0
      ? channelFind.findTokens
      : storeHighlightTokens;
  const effectiveHighlightedTs =
    channelFind.open && channelFind.query.trim() ? channelFind.activeMatchTs : highlightedMessageTs;
  const effectiveFocusTs = channelFind.open ? channelFind.focusTs : focusMessageTs;
  const dndNotice = useChannelDndNotice(activeWorkspaceId, channel);
  const { draggingFiles, dragHandlers } = useFileDropZone(Boolean(channel && activeWorkspaceId), (files) => {
    setPaneUi((p) => ({ ...p, subTab: "messages" }));
    attachFilesRef.current?.(files);
  });

  useEffect(() => {
    if (activeWorkspaceId) void loadCustomEmojis(activeWorkspaceId);
  }, [activeWorkspaceId, loadCustomEmojis]);

  useEffect(() => {
    setPaneUi((p) => ({
      ...p,
      detailsOpen: false,
      exportOpen: false,
      subTab: "messages",
      activeCanvasId: null,
      showScrollBottom: false,
    }));
  }, [activeChannelId]);

  if (!channel) {
    return <MessageEmptyState error={messageError} onReimport={() => setActivePanel("import")} />;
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
        id="sl-main-messages"
        aria-label={`Conversation ${formatConversationName(channel)}`}
        {...dragHandlers}
        className="relative flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]"
      >
        {draggingFiles && <FileDropOverlay targetLabel={formatConversationName(channel)} />}
        <MessageHeader
          channel={channel}
          status={messagesReq.status}
          detailsOpen={paneUi.detailsOpen}
          onToggleDetails={() => setPaneUi((p) => ({ ...p, detailsOpen: !p.detailsOpen }))}
          onSync={() => void selectChannel(channel.id, true)}
          onSearchInChannel={() => {
            const prefix =
              channel.conversationType === "im"
                ? `in:@${formatConversationName(channel)} `
                : `in:#${channel.name} `;
            typeSearch(prefix);
            setSearchInlineOpen(true);
          }}
          onExportArchive={() => setPaneUi((p) => ({ ...p, exportOpen: true }))}
          onOpenWorkflows={() => setPaneUi((p) => ({ ...p, workflowsOpen: true }))}
          onOpenCatchup={() => setPaneUi((p) => ({ ...p, catchupOpen: true }))}
        />

        <ChannelSubTabs
          activeTab={paneUi.subTab}
          showAppHome={Boolean(channel.isBot && channel.dmUserId)}
          canvases={channelCanvases}
          activeCanvasId={paneUi.activeCanvasId}
          onSelect={(subTab) => setPaneUi((p) => ({ ...p, subTab }))}
          onSelectCanvas={(activeCanvasId) => setPaneUi((p) => ({ ...p, activeCanvasId }))}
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

        {paneUi.subTab === "app_home" && activeWorkspaceId && channel.dmUserId && (
          <AppHomeView
            workspaceId={activeWorkspaceId}
            channelId={channel.id}
            botUserId={channel.dmUserId}
            appName={formatConversationName(channel)}
          />
        )}
        {paneUi.subTab === "canvas" && activeWorkspaceId && (
          <ChannelCanvasTab
            workspaceId={activeWorkspaceId}
            channelId={channel.id}
            channelLabel={formatConversationName(channel)}
            canvases={channelCanvases}
            selectedCanvasId={paneUi.activeCanvasId}
            isLoading={canvasesQuery.isLoading}
            isFetching={canvasesQuery.isFetching}
            onSelectCanvasId={(activeCanvasId) => setPaneUi((p) => ({ ...p, activeCanvasId }))}
            onRefresh={() => void canvasesQuery.refetch()}
          />
        )}
        {paneUi.subTab === "lists" && activeWorkspaceId && (
          <ChannelListsTab
            workspaceId={activeWorkspaceId}
            channelId={channel.id}
            channelLabel={formatConversationName(channel)}
          />
        )}
        {paneUi.subTab !== "messages" &&
          paneUi.subTab !== "app_home" &&
          paneUi.subTab !== "canvas" &&
          paneUi.subTab !== "lists" &&
          activeWorkspaceId && (
          <ChannelSubTabViews
            workspaceId={activeWorkspaceId}
            channelId={channel.id}
            activeTab={paneUi.subTab}
            onJumpToMessage={(ts) => {
              setPaneUi((p) => ({ ...p, subTab: "messages" }));
              void openSearchHit(channel.id, ts);
            }}
          />
        )}
        <Activity mode={paneUi.subTab === "messages" ? "visible" : "hidden"}>
          <div className="relative flex min-h-0 flex-1 flex-col">
            {channelFind.open && (
              <ChannelFindBar
                channelLabel={formatConversationName(channel)}
                query={channelFind.query}
                matchIndex={channelFind.matchIndex}
                totalMatches={channelFind.totalMatches}
                focusNonce={channelFind.focusNonce}
                onQueryChange={channelFind.setQuery}
                onStep={channelFind.step}
                onPromoteGlobal={() => {
                  const prefix =
                    channel.conversationType === "im"
                      ? `in:@${formatConversationName(channel)}`
                      : `in:#${channel.name}`;
                  const q = `${prefix} ${channelFind.query.trim()}`.trim();
                  channelFind.close();
                  typeSearch(q);
                  useAppStore.getState().showSearchResults();
                }}
                onClose={channelFind.close}
              />
            )}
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
                focusMessageTs={effectiveFocusTs}
                highlightedMessageTs={effectiveHighlightedTs}
                highlightTokens={effectiveHighlightTokens}
                onClearFocus={channelFind.open ? channelFind.clearFocus : clearFocusMessage}
                onLoadMore={() => void loadMoreMessages()}
                onDistanceFromBottomChange={(showScrollBottom) =>
                  setPaneUi((p) => ({ ...p, showScrollBottom }))
                }
                onAddReaction={(ts, name) => void addReaction(ts, name)}
                onOpenThread={(ts) => void openThread(ts)}
                onForward={(forwardingMsg) => setPaneUi((p) => ({ ...p, forwardingMsg }))}
                onPin={(ts) => void handlePin(ts)}
                onEdit={(ts, text) => editMessage(ts, text)}
                onDelete={(ts) => void deleteMessage(ts)}
                scrollToBottomRef={scrollToBottomRef}
              />
            )}

            <MessageJumpButton
              hasNewer={messagesHasNewer}
              showScrollBottom={paneUi.showScrollBottom}
              onReloadLatest={() => void selectChannel(channel.id, true)}
              onScrollBottom={() => scrollToBottomRef.current?.()}
            />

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

      <MessagePaneSidePanels
        workspaceId={activeWorkspaceId}
        channel={channel}
        channelLabel={formatConversationName(channel)}
        messageCount={messages.length}
        detailsOpen={paneUi.detailsOpen}
        exportOpen={paneUi.exportOpen}
        forwardingMsg={paneUi.forwardingMsg}
        onSync={() => void selectChannel(channel.id, true)}
        onCloseDetails={() => setPaneUi((p) => ({ ...p, detailsOpen: false }))}
        onCloseExport={() => setPaneUi((p) => ({ ...p, exportOpen: false }))}
        onCloseForward={() => setPaneUi((p) => ({ ...p, forwardingMsg: null }))}
      />

      {paneUi.workflowsOpen && activeWorkspaceId && (
        <WorkflowsModal
          workspaceId={activeWorkspaceId}
          channelId={channel.id}
          channelLabel={formatConversationName(channel)}
          onClose={() => setPaneUi((p) => ({ ...p, workflowsOpen: false }))}
        />
      )}

      {paneUi.catchupOpen && (
        <CatchupSummaryPanel
          scopeLabel={formatConversationName(channel)}
          messages={messages.map((m) => ({
            author: m.userName || m.userId || "User",
            text: m.text,
            ts: m.ts,
          }))}
          onOpenSettings={() => setActivePanel("settings")}
          onClose={() => setPaneUi((p) => ({ ...p, catchupOpen: false }))}
        />
      )}
    </div>
  );
}
