import { AppHomeView } from "@/features/apps/AppHomeView";
import { ChannelCanvasTab } from "@/features/canvas/ChannelCanvasTab";
import type { useChannelCanvases } from "@/features/canvas/useChannelCanvases";
import { ChannelListsTab } from "@/features/lists/ChannelListsTab";
import type { Conversation } from "@/types";
import type { ChannelSubTab } from "./ChannelSubTabs";
import { ChannelSubTabViews } from "./ChannelSubTabViews";

interface ChannelPaneTabContentProps {
  workspaceId: string | null;
  channel: Conversation;
  channelLabel: string;
  activeTab: ChannelSubTab;
  canvasesQuery: ReturnType<typeof useChannelCanvases>;
  activeCanvasId: string | null;
  onSelectCanvas: (id: string | null) => void;
  onJumpToMessage: (ts: string) => void;
}

export function ChannelPaneTabContent({
  workspaceId,
  channel,
  channelLabel,
  activeTab,
  canvasesQuery,
  activeCanvasId,
  onSelectCanvas,
  onJumpToMessage,
}: ChannelPaneTabContentProps) {
  if (!workspaceId || activeTab === "messages") return null;

  if (activeTab === "app_home") {
    return channel.dmUserId ? (
      <AppHomeView
        workspaceId={workspaceId}
        channelId={channel.id}
        botUserId={channel.dmUserId}
        appName={channelLabel}
      />
    ) : null;
  }
  if (activeTab === "canvas") {
    return (
      <ChannelCanvasTab
        workspaceId={workspaceId}
        channelId={channel.id}
        channelLabel={channelLabel}
        canvases={canvasesQuery.data ?? []}
        selectedCanvasId={activeCanvasId}
        isLoading={canvasesQuery.isLoading}
        isFetching={canvasesQuery.isFetching}
        onSelectCanvasId={onSelectCanvas}
        onRefresh={() => void canvasesQuery.refetch()}
      />
    );
  }
  if (activeTab === "lists") {
    return (
      <ChannelListsTab
        workspaceId={workspaceId}
        channelId={channel.id}
        channelLabel={channelLabel}
      />
    );
  }
  return (
    <ChannelSubTabViews
      workspaceId={workspaceId}
      channelId={channel.id}
      activeTab={activeTab}
      onJumpToMessage={onJumpToMessage}
    />
  );
}
