import { Activity, useEffect, useRef, useState } from "react";
import { useChannelCanvases } from "@/features/canvas/useChannelCanvases";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";
import { ChannelPaneTabContent } from "./ChannelPaneTabContent";
import { type ChannelSubTab, ChannelSubTabs } from "./ChannelSubTabs";
import { FileDropOverlay } from "./ComposerAttachmentTray";
import { MessageErrorBanner } from "./MessageErrorBanner";
import { MessageHeader } from "./MessageHeader";
import { MessageEmptyState, MessagePaneSidePanels } from "./MessagePaneOverlays";
import { MessageTimeline } from "./MessageTimeline";
import { useChannelDndNotice } from "./useChannelDndNotice";
import { useChannelFind } from "./useChannelFind";
import { useFileDropZone } from "./useFileDropZone";

interface MessagePaneUi {
  detailsOpen: boolean;
  exportOpen: boolean;
  workflowsOpen: boolean;
  catchupOpen: boolean;
  subTab: ChannelSubTab;
  activeCanvasId: string | null;
  showScrollBottom: boolean;
  forwardingMsg: Message | null;
}

export function MessagePane() {
  const {
    activeWorkspaceId,
    conversations,
    activeChannelId,
    messages,
    messagesReq,
    messageError,
    selectChannel,
    openSearchHit,
    typeSearch,
    setSearchInlineOpen,
    setActivePanel,
    loadCustomEmojis,
  } = useAppStore();

  const [paneUi, setPaneUi] = useState<MessagePaneUi>({
    detailsOpen: false,
    exportOpen: false,
    workflowsOpen: false,
    catchupOpen: false,
    subTab: "messages",
    activeCanvasId: null,
    showScrollBottom: false,
    forwardingMsg: null,
  });
  const attachFilesRef = useRef<((files: File[]) => void) | null>(null);
  const updateUi = (patch: Partial<MessagePaneUi>) =>
    setPaneUi((current) => ({ ...current, ...patch }));
  const showMessages = () => updateUi({ subTab: "messages" });
  const selectCanvas = (activeCanvasId: string | null) => updateUi({ activeCanvasId });

  const channel = conversations.find((c) => c.id === activeChannelId) ?? null;
  const canvasesQuery = useChannelCanvases(activeWorkspaceId, channel?.id ?? null);
  const channelFind = useChannelFind(activeChannelId, messages, showMessages);
  const dndNotice = useChannelDndNotice(activeWorkspaceId, channel);
  const { draggingFiles, dragHandlers } = useFileDropZone(
    Boolean(channel && activeWorkspaceId),
    (files) => {
      showMessages();
      attachFilesRef.current?.(files);
    },
  );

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

  const reimport = () => setActivePanel("import");
  if (!channel) {
    return <MessageEmptyState error={messageError} onReimport={reimport} />;
  }

  const channelLabel = formatConversationName(channel);
  const searchPrefix =
    channel.conversationType === "im" ? `in:@${channelLabel}` : `in:#${channel.name}`;
  const sync = () => void selectChannel(channel.id, true);

  return (
    <div className="flex min-w-0 flex-1 overflow-hidden">
      <main
        id="sl-main-messages"
        aria-label={`Conversation ${channelLabel}`}
        {...dragHandlers}
        className="relative flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]"
      >
        {draggingFiles && <FileDropOverlay targetLabel={channelLabel} />}
        <MessageHeader
          channel={channel}
          status={messagesReq.status}
          detailsOpen={paneUi.detailsOpen}
          onToggleDetails={() => setPaneUi((p) => ({ ...p, detailsOpen: !p.detailsOpen }))}
          onSync={sync}
          onSearchInChannel={() => {
            typeSearch(`${searchPrefix} `);
            setSearchInlineOpen(true);
          }}
          onExportArchive={() => updateUi({ exportOpen: true })}
          onOpenWorkflows={() => updateUi({ workflowsOpen: true })}
          onOpenCatchup={() => updateUi({ catchupOpen: true })}
        />

        <ChannelSubTabs
          activeTab={paneUi.subTab}
          showAppHome={Boolean(channel.isBot && channel.dmUserId)}
          canvases={canvasesQuery.data ?? []}
          activeCanvasId={paneUi.activeCanvasId}
          onSelect={(subTab) => updateUi({ subTab })}
          onSelectCanvas={selectCanvas}
        />

        {messagesReq.status === "loading" && (
          <div className="h-0.5 w-full overflow-hidden bg-[var(--sl-canvas-border)]">
            <div className="h-full w-1/2 animate-pulse bg-[var(--sl-link)]" />
          </div>
        )}

        {messageError && (
          <MessageErrorBanner error={messageError} onReimport={reimport} onRetry={sync} />
        )}

        <ChannelPaneTabContent
          workspaceId={activeWorkspaceId}
          channel={channel}
          channelLabel={channelLabel}
          activeTab={paneUi.subTab}
          canvasesQuery={canvasesQuery}
          activeCanvasId={paneUi.activeCanvasId}
          onSelectCanvas={selectCanvas}
          onJumpToMessage={(ts) => {
            showMessages();
            void openSearchHit(channel.id, ts);
          }}
        />
        <Activity mode={paneUi.subTab === "messages" ? "visible" : "hidden"}>
          <MessageTimeline
            channel={channel}
            channelLabel={channelLabel}
            searchPrefix={searchPrefix}
            channelFind={channelFind}
            dndNotice={dndNotice}
            showScrollBottom={paneUi.showScrollBottom}
            onDistanceFromBottomChange={(showScrollBottom) => updateUi({ showScrollBottom })}
            onForward={(forwardingMsg) => updateUi({ forwardingMsg })}
            onSync={sync}
            attachFilesRef={attachFilesRef}
          />
        </Activity>
      </main>

      <MessagePaneSidePanels
        workspaceId={activeWorkspaceId}
        channel={channel}
        channelLabel={channelLabel}
        messages={messages}
        detailsOpen={paneUi.detailsOpen}
        exportOpen={paneUi.exportOpen}
        forwardingMsg={paneUi.forwardingMsg}
        onSync={sync}
        onCloseDetails={() => updateUi({ detailsOpen: false })}
        onCloseExport={() => updateUi({ exportOpen: false })}
        onCloseForward={() => updateUi({ forwardingMsg: null })}
        onCloseWorkflows={
          paneUi.workflowsOpen ? () => updateUi({ workflowsOpen: false }) : undefined
        }
        onCloseCatchup={paneUi.catchupOpen ? () => updateUi({ catchupOpen: false }) : undefined}
        onOpenSettings={() => setActivePanel("settings")}
      />
    </div>
  );
}
