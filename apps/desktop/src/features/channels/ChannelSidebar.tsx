import { useCallback, useEffect, useMemo, useState } from "react";
import { HuddleDockBar } from "@/features/huddles/HuddleDockBar";
import { useResizablePanel } from "@/hooks/useResizablePanel";
import { useSplitViewStore } from "@/lib/splitViewStore";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation, SidebarSectionInfo } from "@/types";
import { ConversationContextMenu } from "./ConversationContextMenu";
import { SidebarFilterBar } from "./SidebarFilterBar";
import { SidebarSectionList } from "./SidebarSectionList";
import { SidebarSectionModal } from "./SidebarSectionModal";
import { SidebarExpiredBanner, SidebarLoadingSkeleton } from "./SidebarStatusChrome";
import { SidebarTopShortcuts } from "./SidebarTopShortcuts";
import { useCustomSections } from "./useCustomSections";
import { useSidebarCollapsed } from "./useSidebarCollapsed";
import { DEFAULT_SIDEBAR_WIDTH } from "./useSidebarFavorites";
import { useSidebarSections } from "./useSidebarSections";
import { WorkspaceDropdown } from "./WorkspaceDropdown";

interface SidebarUiState {
  filter: string;
  contextMenu: { x: number; y: number; conv: Conversation } | null;
  sectionModal: { mode: "create" } | { mode: "rename"; section: SidebarSectionInfo } | null;
}

export function ChannelSidebar() {
  const store = useAppStore();
  const [ui, setUi] = useState<SidebarUiState>({
    filter: "",
    contextMenu: null,
    sectionModal: null,
  });

  useEffect(() => {
    setUi({ filter: "", contextMenu: null, sectionModal: null });
  }, [store.activeWorkspaceId]);

  const { isSectionOpen, toggleSection } = useSidebarCollapsed(store.activeWorkspaceId);
  const { width, startResize, resetWidth } = useResizablePanel({
    storageKey: "slacklite:sidebar-width",
    defaultWidth: DEFAULT_SIDEBAR_WIDTH,
    minWidth: 190,
    maxWidth: 420,
    side: "left",
  });
  const custom = useCustomSections(store.activeWorkspaceId);
  const mutedIds = useMemo(
    () =>
      new Set(
        store.activeWorkspaceId ? (store.mutedByWorkspace[store.activeWorkspaceId] ?? []) : [],
      ),
    [store.activeWorkspaceId, store.mutedByWorkspace],
  );

  const handleSelectChannel = useCallback(
    (id: string) => void store.selectChannel(id, false),
    [store.selectChannel],
  );

  const grouped = useSidebarSections({
    conversations: store.conversations,
    definedSections: custom.sections,
    sortMode: custom.sortMode,
    filter: ui.filter,
    unreadsOnly: store.unreadsOnly,
    mutedIds,
    activeChannelId: store.activeChannelId,
    onSelectChannel: handleSelectChannel,
  });

  const activeWorkspace = store.workspaces.find((w) => w.id === store.activeWorkspaceId) ?? null;
  if (!activeWorkspace) return null;

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-r border-[var(--sl-sidebar-border)] bg-[var(--sl-sidebar-bg)] text-[var(--sl-sidebar-text)] select-none"
    >
      <WorkspaceDropdown
        activeWorkspace={activeWorkspace}
        workspaces={store.workspaces}
        sessionStatus={store.sessionStatus}
        loadingConversations={store.loadingConversations}
        onSelectWorkspace={(id) => void store.selectWorkspace(id)}
        onRefresh={() => void store.loadConversations(activeWorkspace.id, true)}
        onCompose={() => store.setNewDmOpen(true)}
        onOpenSettings={() => store.setActivePanel("settings")}
        onOpenImport={() => store.setActivePanel("import")}
      />

      <SidebarFilterBar
        filter={ui.filter}
        unreadsOnly={store.unreadsOnly}
        sortMode={custom.sortMode}
        onFilterChange={(filter) => setUi((prev) => ({ ...prev, filter }))}
        onToggleUnreadsOnly={() => store.setUnreadsOnly(!store.unreadsOnly)}
        onCycleSortMode={custom.cycleSortMode}
        onCreateSection={() => setUi((prev) => ({ ...prev, sectionModal: { mode: "create" } }))}
      />

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        <SidebarTopShortcuts
          activeSubView={store.railView === "home" ? store.homeSubView : "channel"}
          unreadCount={grouped.unreadIds.length}
          draftCount={Object.keys(store.drafts).length}
          savedCount={
            (store.activeWorkspaceId ? (store.savedByWorkspace[store.activeWorkspaceId] ?? []) : [])
              .length
          }
          onSelect={store.setHomeSubView}
        />

        {store.loadingConversations && store.conversations.length === 0 ? (
          <SidebarLoadingSkeleton />
        ) : (
          <SidebarSectionList
            activeWorkspaceUserId={activeWorkspace.userId}
            activeChannelId={store.activeChannelId}
            isChannelView={store.railView === "home" && store.homeSubView === "channel"}
            loadingMessages={store.loadingMessages}
            unreadsOnly={store.unreadsOnly}
            starringChannelIds={store.starringChannelIds}
            mutedIds={mutedIds}
            drafts={store.drafts}
            starred={grouped.starred}
            customSections={grouped.customSections}
            definedSections={custom.sections}
            channels={grouped.channels}
            directMessages={grouped.directMessages}
            apps={grouped.apps}
            isSectionOpen={isSectionOpen}
            onToggleSection={toggleSection}
            onSelectChannel={handleSelectChannel}
            onToggleStar={(id, starred) => void store.toggleStarConversation(id, starred)}
            onMoveToSection={(id, target) => void custom.moveChannelToSection(id, target)}
            onRenameSection={(section) =>
              setUi((prev) => ({ ...prev, sectionModal: { mode: "rename", section } }))
            }
            onDeleteSection={(section) => void custom.deleteSection(section)}
            onBrowseChannels={() => store.setBrowseChannelsOpen(true)}
            onNewDm={() => store.setNewDmOpen(true)}
            onContextMenu={(x, y, conv) =>
              setUi((prev) => ({ ...prev, contextMenu: { x, y, conv } }))
            }
          />
        )}
      </div>

      {store.sessionStatus?.health === "expired" && (
        <SidebarExpiredBanner
          sessionStatus={store.sessionStatus}
          refreshingSession={store.refreshingSession}
          onRefresh={() => void store.refreshActiveSession()}
          onOpenBrowser={() => void store.openSlackInBrowser(activeWorkspace.url)}
        />
      )}

      {ui.contextMenu && (
        <ConversationContextMenu
          x={ui.contextMenu.x}
          y={ui.contextMenu.y}
          conversation={ui.contextMenu.conv}
          workspaceUrl={activeWorkspace.url}
          starred={ui.contextMenu.conv.sectionName === "Starred"}
          muted={mutedIds.has(ui.contextMenu.conv.id)}
          onClose={() => setUi((prev) => ({ ...prev, contextMenu: null }))}
          onMarkRead={() => void store.markChannelRead(ui.contextMenu!.conv.id)}
          onOpenSplit={() => useSplitViewStore.getState().openSplit(ui.contextMenu!.conv.id)}
          onToggleStar={() =>
            void store.toggleStarConversation(
              ui.contextMenu!.conv.id,
              ui.contextMenu!.conv.sectionName !== "Starred",
            )
          }
          onToggleMute={() => store.toggleMuteChannel(ui.contextMenu!.conv.id)}
          onLeave={() =>
            void store.leaveChannel(
              ui.contextMenu!.conv.id,
              ui.contextMenu!.conv.conversationType === "im" ||
                ui.contextMenu!.conv.conversationType === "mpim",
            )
          }
        />
      )}

      {ui.sectionModal && (
        <SidebarSectionModal
          mode={ui.sectionModal.mode}
          initialName={ui.sectionModal.mode === "rename" ? ui.sectionModal.section.name : ""}
          onClose={() => setUi((prev) => ({ ...prev, sectionModal: null }))}
          onSubmit={(name) =>
            ui.sectionModal?.mode === "rename"
              ? custom.renameSection(ui.sectionModal.section, name)
              : custom.createSection(name)
          }
        />
      )}

      <HuddleDockBar />

      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize · Double-click to reset"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        onDoubleClick={resetWidth}
        className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize transition-colors hover:bg-[var(--sl-link)]/50"
      />
    </aside>
  );
}
