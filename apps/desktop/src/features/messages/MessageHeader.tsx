import { ChevronDown, Globe, Hash, Lock, Star, Users } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useAppStore } from "@/stores/useAppStore";
import { MessageHeaderActions, type MessageHeaderActionsProps } from "./MessageHeaderActions";

type MessageHeaderProps = Omit<MessageHeaderActionsProps, "displayName">;

export function MessageHeader({ channel, onToggleDetails, ...actions }: MessageHeaderProps) {
  const toggleStarConversation = useAppStore((s) => s.toggleStarConversation);
  const displayName = formatConversationName(channel);
  const isIm = channel.conversationType === "im";
  const isStarred = channel.sectionName === "Starred";
  const ChannelIcon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "mpim"
        ? Users
        : Hash;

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

      <MessageHeaderActions
        {...actions}
        channel={channel}
        displayName={displayName}
        onToggleDetails={onToggleDetails}
      />
    </header>
  );
}
