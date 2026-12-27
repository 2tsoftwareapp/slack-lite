import { Bot, Hash, type LucideIcon, MessageCircle, Star } from "lucide-react";
import type { Conversation, SidebarSectionInfo } from "@/types";
import { ConversationRow } from "./ConversationRow";
import { SidebarSection } from "./SidebarSection";
import type { CustomSidebarSection } from "./useSidebarSections";

interface SidebarSectionListProps {
  activeWorkspaceUserId: string | null;
  activeChannelId: string | null;
  isChannelView: boolean;
  loadingMessages: boolean;
  unreadsOnly: boolean;
  starringChannelIds: string[];
  mutedIds: Set<string>;
  drafts: Record<string, string>;
  starred: Conversation[];
  customSections: CustomSidebarSection[];
  definedSections: SidebarSectionInfo[];
  channels: Conversation[];
  directMessages: Conversation[];
  apps: Conversation[];
  isSectionOpen: (title: string) => boolean;
  onToggleSection: (title: string) => void;
  onSelectChannel: (id: string) => void;
  onToggleStar: (id: string, starred: boolean) => void;
  onMoveToSection: (channelId: string, target: SidebarSectionInfo | null) => void;
  onRenameSection: (section: SidebarSectionInfo) => void;
  onDeleteSection: (section: SidebarSectionInfo) => void;
  onBrowseChannels: () => void;
  onNewDm: () => void;
  onContextMenu: (x: number, y: number, conv: Conversation) => void;
}

/** Renders Starred, Custom, Channels, Direct Messages, and Apps drag-and-drop sections. */
export function SidebarSectionList(props: SidebarSectionListProps) {
  const renderRow = (conv: Conversation) => {
    const isStarred = conv.sectionName === "Starred";
    const isActive = props.isChannelView && conv.id === props.activeChannelId;
    return (
      <ConversationRow
        key={conv.id}
        conversation={conv}
        active={isActive}
        loading={props.loadingMessages && isActive}
        starring={props.starringChannelIds.includes(conv.id)}
        isSelfDm={Boolean(conv.dmUserId && conv.dmUserId === props.activeWorkspaceUserId)}
        starred={isStarred}
        muted={props.mutedIds.has(conv.id)}
        hasDraft={Boolean(props.drafts[conv.id]?.trim())}
        onSelect={() => props.onSelectChannel(conv.id)}
        onToggleStar={() => props.onToggleStar(conv.id, !isStarred)}
        onContextMenu={(x, y) => props.onContextMenu(x, y, conv)}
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
      onRename?: () => void;
      onDelete?: () => void;
      footerActionLabel?: string;
      onDropChannel?: (channelId: string) => void;
    },
  ) => {
    const unreadItems = items.filter(
      (c) => c.mentionCount > 0 || (c.hasUnreads && !props.mutedIds.has(c.id)),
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
        open={props.isSectionOpen(title)}
        onToggle={() => props.onToggleSection(title)}
        onAdd={opts?.onAdd}
        addTitle={opts?.addTitle}
        onRename={opts?.onRename}
        onDelete={opts?.onDelete}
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
    <>
      {renderSection("Starred", props.starred, {
        icon: Star,
        emptyText: "Drag and drop important stuff here",
        onDropChannel: (id) => props.onToggleStar(id, true),
      })}
      {props.customSections.map((s) => {
        const info = s.id ? props.definedSections.find((sec) => sec.id === s.id) : undefined;
        return renderSection(s.name, s.items, {
          emptyText: "Drag channels here",
          onDropChannel: info ? (id) => props.onMoveToSection(id, info) : undefined,
          onRename: info ? () => props.onRenameSection(info) : undefined,
          onDelete: info ? () => props.onDeleteSection(info) : undefined,
        });
      })}
      {renderSection("Channels", props.channels, {
        icon: Hash,
        emptyText: props.unreadsOnly ? "No unread channels" : "No channels matched",
        onAdd: props.onBrowseChannels,
        addTitle: "Browse & join channels",
        footerActionLabel: "Add channels",
        onDropChannel: (id) => props.onMoveToSection(id, null),
      })}
      {renderSection("Direct messages", props.directMessages, {
        icon: MessageCircle,
        emptyText: props.unreadsOnly ? "No unread DMs" : "No direct messages",
        onAdd: props.onNewDm,
        addTitle: "Start a new direct message",
        footerActionLabel: "Add teammates",
        onDropChannel: (id) => props.onMoveToSection(id, null),
      })}
      {props.apps.length > 0 && renderSection("Apps", props.apps, { icon: Bot })}
    </>
  );
}
