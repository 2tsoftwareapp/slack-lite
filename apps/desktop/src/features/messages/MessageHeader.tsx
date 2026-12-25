import { AlertCircle, Database, Hash, Info, Loader2, Lock, RefreshCw, Users } from "lucide-react";
import { cn, initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import type { AsyncStatus } from "@/lib/asyncState";
import type { Conversation } from "@/types";

interface MessageHeaderProps {
  channel: Conversation;
  status: AsyncStatus;
  fromCache: boolean;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  onSync: () => void;
}

export function MessageHeader({
  channel,
  status,
  fromCache,
  detailsOpen,
  onToggleDetails,
  onSync,
}: MessageHeaderProps) {
  const loading = status === "loading";
  const displayName = formatConversationName(channel);
  const isIm = channel.conversationType === "im";
  const ChannelIcon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "mpim"
        ? Users
        : Hash;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleDetails}
          title="View conversation details"
          className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-[var(--sl-canvas-hover)]"
        >
          {isIm ? (
            channel.avatarUrl ? (
              <img
                src={channel.avatarUrl}
                alt={displayName}
                className="h-6 w-6 shrink-0 rounded-md object-cover"
              />
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-[10px] font-bold text-[var(--sl-text-primary)]">
                {initialsFrom(displayName)}
              </span>
            )
          ) : (
            <ChannelIcon className="h-4 w-4 shrink-0 text-[var(--sl-text-primary)]" />
          )}
          <h1 className="truncate text-[15px] font-bold text-[var(--sl-text-primary)]">
            {displayName}
          </h1>
        </button>

        {channel.topic && (
          <p className="hidden truncate border-l border-[var(--sl-canvas-border)] pl-2.5 text-xs text-[var(--sl-text-muted)] md:block">
            {channel.topic}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {channel.numMembers && channel.numMembers > 0 && (
          <button
            type="button"
            onClick={onToggleDetails}
            title={`${channel.numMembers} members`}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1 font-mono text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <Users className="h-3 w-3" />
            {channel.numMembers}
          </button>
        )}

        <span
          className="inline-flex items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[10px]"
          style={{
            color:
              status === "loading"
                ? "var(--sl-link)"
                : status === "error"
                  ? "var(--sl-danger-text)"
                  : fromCache
                    ? "var(--sl-text-muted)"
                    : "var(--sl-presence-online)",
          }}
        >
          {status === "loading" ? (
            <>
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              loading
            </>
          ) : status === "error" ? (
            <>
              <AlertCircle className="h-2.5 w-2.5" />
              error
            </>
          ) : (
            <>
              <Database className="h-2.5 w-2.5" />
              {fromCache ? "cached" : "synced"}
            </>
          )}
        </span>

        <button
          type="button"
          title="Sync latest messages from Slack"
          onClick={onSync}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Sync
        </button>

        <button
          type="button"
          title="Conversation details"
          onClick={onToggleDetails}
          className={cn(
            "rounded-md p-1.5 transition-colors",
            detailsOpen
              ? "bg-[var(--sl-canvas-elevated)] text-[var(--sl-link)]"
              : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]",
          )}
        >
          <Info className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
