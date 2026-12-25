import { useMemo, useState } from "react";
import {
  Hash,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn } from "@/components/ui";
import type { Conversation } from "@/types";

export function ChannelSidebar() {
  const {
    workspaces,
    activeWorkspaceId,
    sessionStatus,
    conversations,
    loadingConversations,
    activeChannelId,
    loadConversations,
    selectChannel,
    setActivePanel,
  } = useAppStore();

  const [filter, setFilter] = useState("");

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const { channels, directMessages } = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const filtered = q
      ? conversations.filter((c) => c.name.toLowerCase().includes(q))
      : conversations;

    const ch: Conversation[] = [];
    const dm: Conversation[] = [];
    for (const conv of filtered) {
      if (conv.conversationType === "im" || conv.conversationType === "mpim") {
        dm.push(conv);
      } else {
        ch.push(conv);
      }
    }
    return { channels: ch, directMessages: dm };
  }, [conversations, filter]);

  if (!activeWorkspace) {
    return null;
  }

  const healthColor =
    sessionStatus?.health === "valid"
      ? "bg-[#34D399]"
      : sessionStatus?.health === "expired"
        ? "bg-[#F87171]"
        : "bg-[#FBBF24]";

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[#232830] bg-[#16191D]">
      {/* Workspace header */}
      <div className="flex items-center justify-between border-b border-[#232830] px-3.5 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", healthColor)} />
            <h2 className="truncate text-sm font-semibold text-[#ECEEF0]">
              {activeWorkspace.name}
            </h2>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#8A939E]">
            {activeWorkspace.userName ? `@${activeWorkspace.userName}` : activeWorkspace.id}
            {activeWorkspace.sourceBrowser ? ` · ${activeWorkspace.sourceBrowser}` : ""}
          </p>
        </div>

        <button
          type="button"
          title="Refresh channels & DMs from Slack"
          onClick={() => void loadConversations(activeWorkspace.id, true)}
          disabled={loadingConversations}
          className="rounded-md p-1.5 text-[#8A939E] hover:bg-[#22272F] hover:text-[#ECEEF0] disabled:opacity-40"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loadingConversations && "animate-spin")} />
        </button>
      </div>

      {/* Filter */}
      <div className="px-3 py-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#757E8A]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter channels & DMs"
            className="w-full rounded-md border border-[#262C35] bg-[#111315] py-1.5 pr-2.5 pl-8 text-xs text-[#ECEEF0] placeholder-[#6E7784] focus:border-[#3A4351] focus:outline-none"
          />
        </div>
      </div>

      {/* Lists */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {loadingConversations && conversations.length === 0 ? (
          <div className="flex items-center gap-2 px-2 py-4 text-xs text-[#8A939E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading conversations...
          </div>
        ) : (
          <>
            <SectionLabel title="Channels" count={channels.length} />
            <div className="space-y-0.5">
              {channels.map((conv) => (
                <ChannelRow
                  key={conv.id}
                  conversation={conv}
                  active={conv.id === activeChannelId}
                  onClick={() => void selectChannel(conv.id, false)}
                />
              ))}
              {channels.length === 0 && (
                <p className="px-2.5 py-1.5 text-[11px] text-[#6E7784]">No channels matched</p>
              )}
            </div>

            <div className="mt-4">
              <SectionLabel title="Direct messages" count={directMessages.length} />
              <div className="space-y-0.5">
                {directMessages.map((conv) => (
                  <ChannelRow
                    key={conv.id}
                    conversation={conv}
                    active={conv.id === activeChannelId}
                    onClick={() => void selectChannel(conv.id, false)}
                  />
                ))}
                {directMessages.length === 0 && (
                  <p className="px-2.5 py-1.5 text-[11px] text-[#6E7784]">No direct messages</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Session expiry quick prompt */}
      {sessionStatus?.health === "expired" && (
        <div className="border-t border-[#3E2326] bg-[#241618] px-3 py-2.5 text-[11px]">
          <p className="font-medium text-[#FCA5A5]">Session expired</p>
          <button
            type="button"
            onClick={() => setActivePanel("import")}
            className="mt-1 text-[#6EE7B7] underline underline-offset-2 hover:text-[#A7F3D0]"
          >
            Re-import browser session
          </button>
        </div>
      )}
    </aside>
  );
}

function SectionLabel({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-[#7D8694]">
      <span>{title}</span>
      <span className="font-mono text-[10px]">{count}</span>
    </div>
  );
}

function ChannelRow({
  conversation,
  active,
  onClick,
}: {
  conversation: Conversation;
  active: boolean;
  onClick: () => void;
}) {
  const Icon =
    conversation.conversationType === "private_channel"
      ? Lock
      : conversation.conversationType === "im"
        ? MessageSquare
        : conversation.conversationType === "mpim"
          ? Users
          : Hash;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
        active
          ? "bg-[#252C35] font-medium text-[#ECEEF0]"
          : "text-[#A7B0BC] hover:bg-[#1E232A] hover:text-[#ECEEF0]",
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-[#7A8491]" />
      <span className="truncate">{conversation.name}</span>
    </button>
  );
}
