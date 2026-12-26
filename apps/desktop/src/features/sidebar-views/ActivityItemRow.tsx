import { AtSign, Bell, Bot, MailPlus, MessageSquareText, Smile } from "lucide-react";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import type { ActivityCategory, ActivityItem } from "./activityFeed";

const CATEGORY_ICON: Record<ActivityCategory, typeof Bell> = {
  mentions: AtSign,
  threads: MessageSquareText,
  reactions: Smile,
  apps: Bot,
  invitations: MailPlus,
};

interface ActivityItemRowProps {
  item: ActivityItem;
  onOpen: () => void;
  onRespondInvite: (inviteId: string, channelName: string, accept: boolean) => void;
}

export function ActivityItemRow({ item, onOpen, onRespondInvite }: ActivityItemRowProps) {
  const Icon = CATEGORY_ICON[item.category];
  const channelName = item.inviteChannelName ?? item.title.replace(/^#/, "");

  return (
    <div
      data-activity-item={item.category}
      data-activity-unread={item.unread ? "true" : "false"}
      className="flex items-start justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 transition-colors hover:border-[var(--sl-link)]/60"
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
      >
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-canvas-bg)] text-[var(--sl-link)]">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {item.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--sl-link)]" />}
            <span className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
              {item.title}
            </span>
            <span className="shrink-0 text-[11px] text-[var(--sl-text-muted)]">
              · {item.subtitle}
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-xs text-[var(--sl-text-secondary)]">
            {item.preview}
          </p>
        </div>
      </button>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {item.ts && (
          <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">
            {formatSlackDate(item.ts)} {formatSlackTs(item.ts)}
          </span>
        )}
        {item.inviteId ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onRespondInvite(item.inviteId!, channelName, true)}
              className="rounded bg-[var(--sl-send-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sl-send-text)] hover:opacity-90"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespondInvite(item.inviteId!, channelName, false)}
              className="rounded border border-[var(--sl-canvas-border)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Decline
            </button>
          </div>
        ) : item.badgeCount ? (
          <span className="rounded-full bg-[var(--sl-presence-error)] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
            {item.badgeCount}
          </span>
        ) : null}
      </div>
    </div>
  );
}
