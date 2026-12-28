import { Activity, Fragment, lazy, Suspense, useEffect, useState } from "react";
import { AppHomeView } from "@/features/apps/AppHomeView";
import type { useChannelCanvases } from "@/features/canvas/useChannelCanvases";
import { ChannelListsTab } from "@/features/lists/ChannelListsTab";
import type { Conversation } from "@/types";
import type { ChannelSubTab } from "./ChannelSubTabs";
import { ChannelSubTabViews } from "./ChannelSubTabViews";

const ChannelCanvasTab = lazy(() =>
  import("@/features/canvas/ChannelCanvasTab").then(({ ChannelCanvasTab }) => ({
    default: ChannelCanvasTab,
  })),
);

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
  const scope = JSON.stringify([workspaceId, channel.id]);
  const [canvasScope, setCanvasScope] = useState<string | null>(null);
  useEffect(() => {
    if (activeTab === "canvas") setCanvasScope(scope);
  }, [activeTab, scope]);
  if (!workspaceId) return null;

  return (
    <Fragment key={scope}>
      {(activeTab === "canvas" || canvasScope === scope) && (
        <Activity mode={activeTab === "canvas" ? "visible" : "hidden"}>
          <Suspense
            fallback={<p className="p-4 text-sm text-[var(--sl-text-muted)]">Loading Canvas…</p>}
          >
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
          </Suspense>
        </Activity>
      )}
      <Activity mode={activeTab === "lists" ? "visible" : "hidden"}>
        <ChannelListsTab
          workspaceId={workspaceId}
          channelId={channel.id}
          channelLabel={channelLabel}
        />
      </Activity>
      {activeTab === "app_home" && channel.dmUserId && (
        <AppHomeView
          workspaceId={workspaceId}
          channelId={channel.id}
          botUserId={channel.dmUserId}
          appName={channelLabel}
        />
      )}
      {activeTab !== "messages" &&
        activeTab !== "app_home" &&
        activeTab !== "canvas" &&
        activeTab !== "lists" && (
          <ChannelSubTabViews
            workspaceId={workspaceId}
            channelId={channel.id}
            activeTab={activeTab}
            onJumpToMessage={onJumpToMessage}
          />
        )}
    </Fragment>
  );
}
