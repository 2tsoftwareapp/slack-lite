import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Hash,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn, initialsFrom } from "@/components/ui";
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
  const [channelsOpen, setChannelsOpen] = useState(true);
  const [dmsOpen, setDmsOpen] = useState(true);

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

  if (!activeWorkspace) return null;

  const healthColor =
    sessionStatus?.health === "valid"
      ? "var(--sl-presence-online)"
      : sessionStatus?.health === "expired"
        ? "var(--sl-presence-error)"
        : "var(--sl-presence-warn)";

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--sl-sidebar-border)] bg-[var(--sl-sidebar-bg)] text-[var(--sl-sidebar-text)]">
      {/* Workspace header */}
      <div className="flex h-12 items-center justify-between border-b border-[var(--sl-sidebar-border)] px-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[15px] font-bold tracking-tight">
              {activeWorkspace.name}
            </h2>
            <span
              title={`Session: ${sessionStatus?.health ?? "checking"}`}
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: healthColor }}
            />
          </div>
          {activeWorkspace.userName && (
            <p className="truncate text-[11px] text-[var(--sl-sidebar-text-muted)]">
              @{activeWorkspace.userName}
            </p>
          )}
        </div>

        <button
          type="button"
          title="Refresh channels & DMs from Slack"
          onClick={() => void loadConversations(activeWorkspace.id, true)}
          disabled={loadingConversations}
          className="rounded-md p-1.5 text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)] disabled:opacity-40"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loadingConversations && "animate-spin")} />
        </button>
      </div>

      {/* Quick channel jump filter */}
      <div className="px-3 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sl-sidebar-text-muted)]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter channels & DMs"
            className="w-full rounded-md border border-[var(--sl-sidebar-border)] bg-black/15 py-1.5 pr-2.5 pl-8 text-xs text-[var(--sl-sidebar-text)] placeholder-[var(--sl-sidebar-text-muted)] focus:border-[var(--sl-sidebar-text-muted)]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Scrollable channel + DM lists */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {loadingConversations && conversations.length === 0 ? (
          <div className="flex items-center gap-2 px-2 py-4 text-xs text-[var(--sl-sidebar-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading conversations...
          </div>
        ) : (
          <>
            <CollapsibleSection
              title="Channels"
              count={channels.length}
              open={channelsOpen}
              onToggle={() => setChannelsOpen((v) => !v)}
            >
              {channels.map((conv) => (
                <ChannelRow
                  key={conv.id}
                  conversation={conv}
                  active={conv.id === activeChannelId}
                  onClick={() => void selectChannel(conv.id, false)}
                />
              ))}
              {channels.length === 0 && (
                <p className="px-3 py-1 text-[11px] text-[var(--sl-sidebar-text-muted)]">
                  No channels matched
                </p>
              )}
            </CollapsibleSection>

            <div className="mt-3">
              <CollapsibleSection
                title="Direct messages"
                count={directMessages.length}
                open={dmsOpen}
                onToggle={() => setDmsOpen((v) => !v)}
              >
                {directMessages.map((conv) => (
                  <ChannelRow
                    key={conv.id}
                    conversation={conv}
                    active={conv.id === activeChannelId}
                    onClick={() => void selectChannel(conv.id, false)}
                  />
                ))}
                {directMessages.length === 0 && (
                  <p className="px-3 py-1 text-[11px] text-[var(--sl-sidebar-text-muted)]">
                    No direct messages
                  </p>
                )}
              </CollapsibleSection>
            </div>
          </>
        )}
      </div>

      {sessionStatus?.health === "expired" && (
        <div className="border-t border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3.5 py-2.5 text-[11px]">
          <p className="font-semibold text-[var(--sl-danger-text)]">Session expired</p>
          <button
            type="button"
            onClick={() => setActivePanel("import")}
            className="mt-1 font-medium text-[var(--sl-link)] underline underline-offset-2"
          >
            Re-import browser session
          </button>
        </div>
      )}
    </aside>
  );
}

function CollapsibleSection({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded px-2 py-1 text-[12px] font-medium text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]"
      >
        <span className="flex items-center gap-1">
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          {title}
        </span>
        <span className="font-mono text-[10px] opacity-75">{count}</span>
      </button>
      {open && <div className="mt-0.5 space-y-0.5">{children}</div>}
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
  const isDm = conversation.conversationType === "im";
  const Icon =
    conversation.conversationType === "private_channel"
      ? Lock
      : conversation.conversationType === "mpim"
        ? Users
        : Hash;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors",
        active
          ? "bg-[var(--sl-sidebar-active-bg)] font-semibold text-[var(--sl-sidebar-active-text)]"
          : "text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]",
      )}
    >
      {isDm ? (
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-black/25 text-[9px] font-semibold">
          {initialsFrom(conversation.name)}
        </span>
      ) : (
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
      )}
      <span className="truncate">{conversation.name}</span>
    </button>
  );
}
