import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, Hash, Loader2, MessageCircle, Star, type LucideIcon } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";
import { WorkspaceDropdown } from "./WorkspaceDropdown";
import { SidebarFilterBar } from "./SidebarFilterBar";
import { SidebarSection } from "./SidebarSection";
import { SidebarTopShortcuts } from "./SidebarTopShortcuts";
import { ConversationRow } from "./ConversationRow";
import { ConversationContextMenu } from "./ConversationContextMenu";
import { useSidebarCollapsed } from "./useSidebarCollapsed";
import { DEFAULT_SIDEBAR_WIDTH, useSidebarWidth } from "./useSidebarFavorites";
import { useSidebarSections } from "./useSidebarSections";

export function ChannelSidebar() {
  const {
    workspaces,
    activeWorkspaceId,
    sessionStatus,
    refreshingSession,
    conversations,
    loadingConversations,
    activeChannelId,
    loadingMessages,
    homeSubView,
    railView,
    unreadsOnly,
    mutedByWorkspace,
    savedByWorkspace,
    drafts,
    starringChannelIds,
    selectWorkspace,
    loadConversations,
    selectChannel,
    toggleStarConversation,
    toggleMuteChannel,
    markChannelRead,
    leaveChannel,
    setHomeSubView,
    setUnreadsOnly,
    setBrowseChannelsOpen,
    setNewDmOpen,
    refreshActiveSession,
    openSlackInBrowser,
    setActivePanel,
  } = useAppStore();

  const [filter, setFilter] = useState("");
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    conv: Conversation;
  } | null>(null);

  useEffect(() => {
    setFilter("");
    setContextMenu(null);
  }, [activeWorkspaceId]);

  const { isSectionOpen, toggleSection } = useSidebarCollapsed(activeWorkspaceId);
  const { width, updateWidth } = useSidebarWidth();
  const mutedIds = useMemo(
    () => new Set(activeWorkspaceId ? (mutedByWorkspace[activeWorkspaceId] ?? []) : []),
    [activeWorkspaceId, mutedByWorkspace],
  );

  const handleSelectChannel = useCallback(
    (id: string) => void selectChannel(id, false),
    [selectChannel],
  );

  const { starred, customSections, channels, directMessages, apps, unreadIds } = useSidebarSections({
    conversations,
    filter,
    unreadsOnly,
    mutedIds,
    activeChannelId,
    onSelectChannel: handleSelectChannel,
  });

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  if (!activeWorkspace) return null;

  const startResize = (startX: number) => {
    const originWidth = width;
    const onMove = (e: MouseEvent) => updateWidth(originWidth + (e.clientX - startX));
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const renderRow = (conv: Conversation) => {
    const isStarred = conv.sectionName === "Starred";
    const isActive = railView === "home" && homeSubView === "channel" && conv.id === activeChannelId;
    return (
      <ConversationRow
        key={conv.id}
        conversation={conv}
        active={isActive}
        loading={loadingMessages && isActive}
        starring={starringChannelIds.includes(conv.id)}
        isSelfDm={Boolean(conv.dmUserId && conv.dmUserId === activeWorkspace.userId)}
        starred={isStarred}
        muted={mutedIds.has(conv.id)}
        hasDraft={Boolean(drafts[conv.id]?.trim())}
        onSelect={() => handleSelectChannel(conv.id)}
        onToggleStar={() => void toggleStarConversation(conv.id, !isStarred)}
        onContextMenu={(x, y) => setContextMenu({ x, y, conv })}
      />
    );
  };

  const renderSection = (
    title: string,
    items: Conversation[],
    opts?: {
      icon?: LucideIcon;
      emptyText?: string;
      onAdd?: () => void;
      addTitle?: string;
      footerActionLabel?: string;
      onDropChannel?: (channelId: string) => void;
    },
  ) => {
    const unreadItems = items.filter(
      (c) => c.mentionCount > 0 || (c.hasUnreads && !mutedIds.has(c.id)),
    );
    const mentionCount = items.reduce((acc, c) => acc + c.mentionCount, 0);
    return (
      <SidebarSection
        key={title}
        title={title}
        icon={opts?.icon}
        count={items.length}
        unreadCount={unreadItems.length}
        mentionCount={mentionCount}
        open={isSectionOpen(title)}
        onToggle={() => toggleSection(title)}
        onAdd={opts?.onAdd}
        addTitle={opts?.addTitle}
        footerActionLabel={opts?.footerActionLabel}
        onDropChannel={opts?.onDropChannel}
        collapsedChildren={unreadItems.length > 0 ? unreadItems.map(renderRow) : undefined}
      >
        {items.map(renderRow)}
        {items.length === 0 && opts?.emptyText && (
          <p className="px-2.5 py-1.5 text-[12px] text-[var(--sl-sidebar-text-muted)]">
            {opts.emptyText}
          </p>
        )}
      </SidebarSection>
    );
  };

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-r border-[var(--sl-sidebar-border)] bg-[var(--sl-sidebar-bg)] text-[var(--sl-sidebar-text)] select-none"
    >
      <WorkspaceDropdown
        activeWorkspace={activeWorkspace}
        workspaces={workspaces}
        sessionStatus={sessionStatus}
        loadingConversations={loadingConversations}
        onSelectWorkspace={(id) => void selectWorkspace(id)}
        onRefresh={() => void loadConversations(activeWorkspace.id, true)}
        onCompose={() => setNewDmOpen(true)}
        onOpenSettings={() => setActivePanel("settings")}
        onOpenImport={() => setActivePanel("import")}
      />

      <SidebarFilterBar
        filter={filter}
        unreadsOnly={unreadsOnly}
        onFilterChange={setFilter}
        onToggleUnreadsOnly={() => setUnreadsOnly(!unreadsOnly)}
      />

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        <SidebarTopShortcuts
          activeSubView={railView === "home" ? homeSubView : "channel"}
          unreadCount={unreadIds.length}
          draftCount={Object.keys(drafts).length}
          savedCount={(activeWorkspaceId ? (savedByWorkspace[activeWorkspaceId] ?? []) : []).length}
          onSelect={setHomeSubView}
        />

        {loadingConversations && conversations.length === 0 ? (
          <div className="space-y-2 px-2 py-3">
            <div className="flex items-center gap-2 text-xs text-[var(--sl-sidebar-text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading channels &amp; DMs...
            </div>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-6 animate-pulse rounded-md bg-white/10"
                style={{ width: `${65 + ((i * 13) % 30)}%` }}
              />
            ))}
          </div>
        ) : (
          <>
            {renderSection("Starred", starred, {
              icon: Star,
              emptyText: "Drag and drop important stuff here",
              onDropChannel: (id) => void toggleStarConversation(id, true),
            })}
            {customSections.map((s) => renderSection(s.name, s.items))}
            {renderSection("Channels", channels, {
              icon: Hash,
              emptyText: unreadsOnly ? "No unread channels" : "No channels matched",
              onAdd: () => setBrowseChannelsOpen(true),
              addTitle: "Browse & join channels",
              footerActionLabel: "Add channels",
            })}
            {renderSection("Direct messages", directMessages, {
              icon: MessageCircle,
              emptyText: unreadsOnly ? "No unread DMs" : "No direct messages",
              onAdd: () => setNewDmOpen(true),
              addTitle: "Start a new direct message",
              footerActionLabel: "Add teammates",
            })}
            {apps.length > 0 && renderSection("Apps", apps, { icon: Bot })}
          </>
        )}
      </div>

      {sessionStatus?.health === "expired" && (
        <div className="space-y-1.5 border-t border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3.5 py-2.5 text-[11px]">
          <p className="font-semibold text-[var(--sl-danger-text)]">
            Session expired{sessionStatus.errorCode ? ` (${sessionStatus.errorCode})` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            <button
              type="button"
              disabled={refreshingSession}
              onClick={() => void refreshActiveSession()}
              className="font-semibold text-[var(--sl-presence-online)] underline underline-offset-2 disabled:opacity-50"
            >
              {refreshingSession ? "Refreshing..." : "Auto-refresh auth"}
            </button>
            <button
              type="button"
              onClick={() => void openSlackInBrowser(activeWorkspace.url)}
              className="font-semibold text-[var(--sl-link)] underline underline-offset-2"
            >
              Open in browser
            </button>
          </div>
        </div>
      )}

      {contextMenu && (
        <ConversationContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          conversation={contextMenu.conv}
          workspaceUrl={activeWorkspace.url}
          starred={contextMenu.conv.sectionName === "Starred"}
          muted={mutedIds.has(contextMenu.conv.id)}
          onClose={() => setContextMenu(null)}
          onMarkRead={() => void markChannelRead(contextMenu.conv.id)}
          onToggleStar={() =>
            void toggleStarConversation(
              contextMenu.conv.id,
              contextMenu.conv.sectionName !== "Starred",
            )
          }
          onToggleMute={() => toggleMuteChannel(contextMenu.conv.id)}
          onLeave={() =>
            void leaveChannel(
              contextMenu.conv.id,
              contextMenu.conv.conversationType === "im" ||
                contextMenu.conv.conversationType === "mpim",
            )
          }
        />
      )}

      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize · Double-click to reset"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        onDoubleClick={() => updateWidth(DEFAULT_SIDEBAR_WIDTH)}
        className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize transition-colors hover:bg-[var(--sl-link)]/50"
      />
    </aside>
  );
}
