import { useState } from "react";
import {
  Bell,
  BellOff,
  ChevronDown,
  Globe,
  Hash,
  Headphones,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Users,
  Zap,
} from "lucide-react";
import { cn, initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useHuddleStore } from "@/features/huddles/huddleStore";
import { useAppStore } from "@/stores/useAppStore";
import type { AsyncStatus } from "@/lib/asyncState";
import type { Conversation } from "@/types";
import { ChannelMoreMenu } from "./ChannelMoreMenu";

interface MessageHeaderProps {
  channel: Conversation;
  status: AsyncStatus;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  onSync: () => void;
  onSearchInChannel: () => void;
  onExportArchive: () => void;
  onOpenWorkflows?: () => void;
  onOpenCatchup?: () => void;
}

export function MessageHeader({
  channel,
  status,
  detailsOpen,
  onToggleDetails,
  onSync,
  onSearchInChannel,
  onExportArchive,
  onOpenWorkflows,
  onOpenCatchup,
}: MessageHeaderProps) {
  const {
    activeWorkspaceId,
    workspaces,
    mutedByWorkspace,
    messageDensity,
    toggleStarConversation,
    toggleMuteChannel,
    setMessageDensity,
    leaveChannel,
  } = useAppStore();

  const [copiedLink, setCopiedLink] = useState(false);

  const loading = status === "loading";
  const displayName = formatConversationName(channel);
  const isIm = channel.conversationType === "im";
  const isStarred = channel.sectionName === "Starred";
  const isMuted = activeWorkspaceId
    ? (mutedByWorkspace[activeWorkspaceId] ?? []).includes(channel.id)
    : false;
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const ChannelIcon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "mpim"
        ? Users
        : Hash;

  const handleCopyLink = () => {
    const base = activeWorkspace?.url?.replace(/\/$/, "") || "https://app.slack.com";
    const link = `${base}/archives/${channel.id}`;
    void navigator.clipboard?.writeText(link).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1500);
    });
  };

  const activeHuddle = useHuddleStore((s) => s.active);
  const startHuddle = useHuddleStore((s) => s.startHuddle);
  const leaveHuddle = useHuddleStore((s) => s.leaveHuddle);
  const inThisHuddle = activeHuddle?.channelId === channel.id;

  const handleToggleHuddle = () => {
    if (inThisHuddle) {
      leaveHuddle();
    } else {
      startHuddle({
        workspaceId: channel.workspaceId,
        channelId: channel.id,
        channelName: displayName,
        workspaceUrl: activeWorkspace?.url,
      });
    }
  };

  return (
    <header className="relative flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-4">
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          type="button"
          title={isStarred ? "Unstar conversation" : "Star conversation"}
          onClick={() => void toggleStarConversation(channel.id, !isStarred)}
          className="rounded p-1 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-presence-warn)]"
        >
          <Star
            className="h-4 w-4"
            fill={isStarred ? "var(--sl-presence-warn)" : "none"}
            color={isStarred ? "var(--sl-presence-warn)" : "currentColor"}
          />
        </button>

        <button
          type="button"
          onClick={onToggleDetails}
          title="View conversation details"
          className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-[var(--sl-canvas-hover)]"
        >
          {isIm ? (
            <span className="relative shrink-0">
              {channel.avatarUrl ? (
                <img
                  src={channel.avatarUrl}
                  alt={displayName}
                  className="h-6 w-6 rounded-md object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-[10px] font-bold text-[var(--sl-text-primary)]">
                  {initialsFrom(displayName)}
                </span>
              )}
              <span
                className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--sl-canvas-bg)]"
                style={{ backgroundColor: "var(--sl-presence-online)" }}
              />
            </span>
          ) : (
            <ChannelIcon className="h-4 w-4 shrink-0 text-[var(--sl-text-primary)]" />
          )}
          <h1 className="truncate text-[15px] font-bold text-[var(--sl-text-primary)]">
            {displayName}
          </h1>
          {channel.isExtShared && (
            <span
              title="Slack Connect — shared with external organizations"
              className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--sl-link)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sl-link)]"
            >
              <Globe className="h-3 w-3" />
              External
            </span>
          )}
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
        </button>

        {channel.topic && (
          <p className="hidden truncate border-l border-[var(--sl-canvas-border)] pl-2.5 text-xs text-[var(--sl-text-muted)] md:block">
            {channel.topic}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {channel.numMembers && channel.numMembers > 0 && (
          <button
            type="button"
            onClick={onToggleDetails}
            title={`${channel.numMembers} members`}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <span className="flex -space-x-1.5">
              {["A", "B", "C"].slice(0, Math.min(3, channel.numMembers)).map((ch, idx) => (
                <span
                  key={ch}
                  className="flex h-4 w-4 items-center justify-center rounded border border-[var(--sl-canvas-bg)] bg-[var(--sl-badge-bg)] text-[8px] font-bold text-[var(--sl-text-primary)]"
                  style={{ opacity: 1 - idx * 0.12 }}
                >
                  <Users className="h-2.5 w-2.5" />
                </span>
              ))}
            </span>
            <span className="tabular-nums">{channel.numMembers}</span>
          </button>
        )}

        {onOpenCatchup && (
          <button
            type="button"
            data-ai-catchup-btn="true"
            title="AI Catch-up summary"
            onClick={onOpenCatchup}
            className="rounded-md p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-link)]"
          >
            <Sparkles className="h-4 w-4" />
          </button>
        )}

        {onOpenWorkflows && (
          <button
            type="button"
            data-workflows-open-btn="true"
            title="Workflows"
            onClick={onOpenWorkflows}
            className="rounded-md p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-presence-warn)]"
          >
            <Zap className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          data-huddle-start-btn="true"
          title={inThisHuddle ? "Leave Huddle" : "Start or join Huddle"}
          onClick={handleToggleHuddle}
          className={cn(
            "inline-flex items-center gap-1 rounded-md p-1.5 text-xs transition-colors",
            inThisHuddle
              ? "bg-[var(--sl-accent)] px-2 font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
              : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]",
          )}
        >
          <Headphones className="h-4 w-4" />
          {inThisHuddle && <span>Huddle</span>}
        </button>

        <button
          type="button"
          title={isMuted ? "Unmute notifications" : "Mute notifications"}
          onClick={() => toggleMuteChannel(channel.id)}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          {isMuted ? (
            <BellOff className="h-4 w-4 text-[var(--sl-presence-warn)]" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          title={`Search in ${displayName}`}
          onClick={onSearchInChannel}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <Search className="h-4 w-4" />
        </button>

        <button
          type="button"
          title="Sync latest messages from Slack"
          onClick={onSync}
          disabled={loading}
          className="rounded-md p-1.5 text-[var(--sl-text-muted)] transition-colors hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-40"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </button>

        <ChannelMoreMenu
          isIm={isIm}
          detailsOpen={detailsOpen}
          messageDensity={messageDensity}
          copiedLink={copiedLink}
          onToggleDensity={() =>
            setMessageDensity(messageDensity === "compact" ? "cozy" : "compact")
          }
          onCopyLink={handleCopyLink}
          onToggleDetails={onToggleDetails}
          onExportArchive={onExportArchive}
          onLeave={() => void leaveChannel(channel.id, isIm)}
        />
      </div>
    </header>
  );
}
