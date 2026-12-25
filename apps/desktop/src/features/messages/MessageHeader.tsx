import { Database, Hash, Lock, MessageSquare, RefreshCw, Search } from "lucide-react";
import { cn } from "@/components/ui";
import { KEYS, formatShortcut } from "@/lib/keyboard";
import type { Conversation } from "@/types";

interface MessageHeaderProps {
  channel: Conversation;
  fromCache: boolean;
  loading: boolean;
  onOpenSearch: () => void;
  onSync: () => void;
}

export function MessageHeader({
  channel,
  fromCache,
  loading,
  onOpenSearch,
  onSync,
}: MessageHeaderProps) {
  const ChannelIcon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "im"
        ? MessageSquare
        : Hash;
  const searchShortcut = formatShortcut({ key: KEYS.K, mod: true });

  return (
    <header className="flex items-center justify-between border-b border-[#252B34] px-5 py-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <ChannelIcon className="h-4 w-4 shrink-0 text-[#8A939E]" />
          <h1 className="truncate text-sm font-semibold text-[#ECEEF0]">{channel.name}</h1>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px]",
              fromCache ? "bg-[#222831] text-[#9BA3AE]" : "bg-[#172B23] text-[#6EE7B7]",
            )}
          >
            <Database className="h-2.5 w-2.5" />
            {fromCache ? "cached" : "synced"}
          </span>
        </div>
        {channel.topic && (
          <p className="mt-0.5 truncate text-xs text-[#8A939E]">{channel.topic}</p>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          title={`Search messages (${searchShortcut})`}
          onClick={onOpenSearch}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#16191D] px-2.5 py-1.5 text-xs text-[#B8C0CA] hover:bg-[#232931]"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <kbd className="rounded bg-[#22272F] px-1 py-0.5 font-mono text-[10px] text-[#8A939E]">
            {searchShortcut}
          </kbd>
        </button>
        <button
          type="button"
          title="Fetch latest messages from Slack"
          onClick={onSync}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#16191D] px-2.5 py-1.5 text-xs text-[#B8C0CA] hover:bg-[#232931] disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Sync
        </button>
      </div>
    </header>
  );
}
