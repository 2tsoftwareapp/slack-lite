import { useCallback, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";
import { WorkspaceDropdown } from "./WorkspaceDropdown";
import { SidebarSection } from "./SidebarSection";
import { ConversationRow } from "./ConversationRow";
import { useSidebarWidth } from "./useSidebarFavorites";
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
    selectWorkspace,
    loadConversations,
    selectChannel,
    toggleStarConversation,
    refreshActiveSession,
    openSlackInBrowser,
    setActivePanel,
  } = useAppStore();

  const [filter, setFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ Apps: true });
  const isSectionOpen = (name: string) => !collapsed[name];
  const toggleSection = (name: string) =>
    setCollapsed((prev) => ({ ...prev, [name]: !prev[name] }));

  const { width, updateWidth } = useSidebarWidth();

  const handleSelectChannel = useCallback(
    (id: string) => {
      void selectChannel(id, false);
    },
    [selectChannel],
  );

  const { starred, customSections, channels, directMessages, apps } = useSidebarSections({
    conversations,
    filter,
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
    return (
      <ConversationRow
        key={conv.id}
        conversation={conv}
        active={conv.id === activeChannelId}
        loading={loadingMessages && conv.id === activeChannelId}
        isSelfDm={Boolean(conv.dmUserId && conv.dmUserId === activeWorkspace.userId)}
        starred={isStarred}
        onSelect={() => handleSelectChannel(conv.id)}
        onToggleStar={() => void toggleStarConversation(conv.id, !isStarred)}
      />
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
        onOpenSettings={() => setActivePanel("settings")}
        onOpenImport={() => setActivePanel("import")}
      />

      <div className="px-3 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-sidebar-text-muted)]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter channels & DMs"
            className="w-full rounded-md border border-[var(--sl-sidebar-border)] bg-black/15 py-1.5 pr-7 pl-8 text-xs text-[var(--sl-sidebar-text)] placeholder-[var(--sl-sidebar-text-muted)] focus:border-[var(--sl-sidebar-text-muted)]/60 focus:outline-none"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter("")}
              className="absolute top-1.5 right-2 rounded p-0.5 text-[var(--sl-sidebar-text-muted)] hover:text-[var(--sl-sidebar-text)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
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
            {starred.length > 0 && (
              <SidebarSection
                title="Starred"
                count={starred.length}
                open={isSectionOpen("Starred")}
                onToggle={() => toggleSection("Starred")}
              >
                {starred.map(renderRow)}
              </SidebarSection>
            )}

            {customSections.map((section) => (
              <SidebarSection
                key={section.name}
                title={section.name}
                count={section.items.length}
                open={isSectionOpen(section.name)}
                onToggle={() => toggleSection(section.name)}
              >
                {section.items.map(renderRow)}
              </SidebarSection>
            ))}

            <SidebarSection
              title="Channels"
              count={channels.length}
              open={isSectionOpen("Channels")}
              onToggle={() => toggleSection("Channels")}
            >
              {channels.map(renderRow)}
              {channels.length === 0 && (
                <p className="px-3 py-1 text-[11px] text-[var(--sl-sidebar-text-muted)]">
                  No channels matched
                </p>
              )}
            </SidebarSection>

            <SidebarSection
              title="Direct messages"
              count={directMessages.length}
              open={isSectionOpen("Direct messages")}
              onToggle={() => toggleSection("Direct messages")}
            >
              {directMessages.map(renderRow)}
              {directMessages.length === 0 && (
                <p className="px-3 py-1 text-[11px] text-[var(--sl-sidebar-text-muted)]">
                  No direct messages
                </p>
              )}
            </SidebarSection>

            {apps.length > 0 && (
              <SidebarSection
                title="Apps"
                count={apps.length}
                open={isSectionOpen("Apps")}
                onToggle={() => toggleSection("Apps")}
              >
                {apps.map(renderRow)}
              </SidebarSection>
            )}
          </>
        )}
      </div>

      {sessionStatus?.health === "expired" && (
        <div className="space-y-1.5 border-t border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3.5 py-2.5 text-[11px]">
          <p className="font-semibold text-[var(--sl-danger-text)]">
            Session expired{sessionStatus.errorCode ? ` (${sessionStatus.errorCode})` : ""}
          </p>
          {sessionStatus.message && (
            <p className="leading-snug text-[var(--sl-danger-muted)]">{sessionStatus.message}</p>
          )}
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
              Open {activeWorkspace.name} in browser
            </button>
          </div>
        </div>
      )}

      <div
        role="separator"
        aria-orientation="vertical"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        className="absolute top-0 right-0 h-full w-1 cursor-col-resize hover:bg-[var(--sl-link)]/50"
      />
    </aside>
  );
}
