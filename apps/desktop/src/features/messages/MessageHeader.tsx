import { Database, Hash, Lock, MessageSquare, RefreshCw, Users } from "lucide-react";
import { cn } from "@/components/ui";
import type { Conversation } from "@/types";

interface MessageHeaderProps {
  channel: Conversation;
  fromCache: boolean;
  loading: boolean;
  onSync: () => void;
}

export function MessageHeader({ channel, fromCache, loading, onSync }: MessageHeaderProps) {
  const ChannelIcon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "im"
        ? MessageSquare
        : channel.conversationType === "mpim"
          ? Users
          : Hash;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <ChannelIcon className="h-4 w-4 shrink-0 text-[var(--sl-text-primary)]" />
          <h1 className="truncate text-[15px] font-bold text-[var(--sl-text-primary)]">
            {channel.name}
          </h1>
        </div>
        {channel.topic && (
          <p className="hidden truncate border-l border-[var(--sl-canvas-border)] pl-2.5 text-xs text-[var(--sl-text-muted)] md:block">
            {channel.topic}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className="inline-flex items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[10px]"
          style={{
            color: fromCache ? "var(--sl-text-muted)" : "var(--sl-presence-online)",
          }}
        >
          <Database className="h-2.5 w-2.5" />
          {fromCache ? "cached" : "synced"}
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
      </div>
    </header>
  );
}
