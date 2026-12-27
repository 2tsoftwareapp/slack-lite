import { Hash, Lock, MessageSquare, Users, X } from "lucide-react";
import { Activity, useState } from "react";
import { initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useKeyListener } from "@/hooks/useKeyListener";
import { useResizablePanel } from "@/hooks/useResizablePanel";
import { KEYS } from "@/lib/keyboard";
import type { Conversation } from "@/types";
import { ChannelAboutTab } from "./ChannelAboutTab";
import { ChannelAdminSection } from "./ChannelAdminSection";
import { ChannelConnectSection } from "./ChannelConnectSection";
import { ChannelMembersSection } from "./ChannelMembersSection";

interface ChannelDetailsPanelProps {
  channel: Conversation;
  messageCount: number;
  onSync: () => void;
  onClose: () => void;
}

type DetailsTab = "about" | "members" | "settings";

/** Official-Slack-style tabbed Details drawer (About | Members | Settings) using React 19 Activity. */
export function ChannelDetailsPanel({
  channel,
  messageCount,
  onSync,
  onClose,
}: ChannelDetailsPanelProps) {
  const { width, dragging, startResize, resetWidth } = useResizablePanel({
    storageKey: "slacklite:details-panel-width",
    defaultWidth: 340,
    minWidth: 280,
    maxWidth: 520,
    side: "right",
  });

  const [tab, setTab] = useState<DetailsTab>("about");

  const isChannel =
    channel.conversationType === "public_channel" || channel.conversationType === "private_channel";
  const activeTab: DetailsTab = isChannel ? tab : "about";

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const displayName = formatConversationName(channel);
  const typeLabel =
    channel.conversationType === "private_channel"
      ? "Private channel"
      : channel.conversationType === "im"
        ? "Direct message"
        : channel.conversationType === "mpim"
          ? "Group direct message"
          : "Public channel";

  const Icon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "im"
        ? MessageSquare
        : channel.conversationType === "mpim"
          ? Users
          : Hash;

  const tabs: { id: DetailsTab; label: string }[] = isChannel
    ? [
        { id: "about", label: "About" },
        { id: "members", label: `Members${channel.numMembers ? ` (${channel.numMembers})` : ""}` },
        { id: "settings", label: "Settings" },
      ]
    : [{ id: "about", label: "About" }];

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize · Double-click to reset"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        onDoubleClick={resetWidth}
        className={`absolute top-0 -left-1 z-20 h-full w-2 cursor-col-resize transition-colors ${
          dragging ? "bg-[var(--sl-link)]/70" : "hover:bg-[var(--sl-link)]/50"
        }`}
      />

      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {channel.conversationType === "im" && channel.avatarUrl ? (
            <img
              src={channel.avatarUrl}
              alt={displayName}
              className="h-9 w-9 shrink-0 rounded-lg object-cover"
            />
          ) : channel.conversationType === "im" ? (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
              {initialsFrom(displayName)}
            </div>
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)]">
              <Icon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
                {displayName}
              </h2>
              {channel.isExtShared && (
                <span className="shrink-0 rounded bg-[var(--sl-link)]/20 px-1 py-0.2 text-[9px] font-bold text-[var(--sl-link)]">
                  EXT
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--sl-text-muted)]">{typeLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex gap-1 border-b border-[var(--sl-canvas-border)] px-4" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            data-details-tab={t.id}
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-2 py-2 text-xs font-semibold transition-colors ${
              activeTab === t.id
                ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 text-xs">
        <Activity mode={activeTab === "about" ? "visible" : "hidden"}>
          <ChannelAboutTab channel={channel} messageCount={messageCount} onSync={onSync} />
        </Activity>

        <Activity mode={activeTab === "members" ? "visible" : "hidden"}>
          <ChannelMembersSection channel={channel} />
        </Activity>

        <Activity mode={activeTab === "settings" ? "visible" : "hidden"}>
          <div className="space-y-3">
            <ChannelConnectSection channel={channel} />
            <ChannelAdminSection channel={channel} />
          </div>
        </Activity>
      </div>
    </aside>
  );
}
