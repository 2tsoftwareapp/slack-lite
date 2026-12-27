import { Loader2, UserMinus } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import type { WorkspaceUser } from "@/types";

export function memberDisplayLabel(user: WorkspaceUser): string {
  return user.displayName?.trim() || user.realName?.trim() || user.username?.trim() || user.id;
}

interface ChannelMemberRowProps {
  member: WorkspaceUser;
  isSelf: boolean;
  online: boolean;
  busy: boolean;
  kickingThis: boolean;
  onKick: (member: WorkspaceUser) => void;
}

/** Single member row with presence dot, bot badge, and hover kick button. */
export function ChannelMemberRow({
  member,
  isSelf,
  online,
  busy,
  kickingThis,
  onKick,
}: ChannelMemberRowProps) {
  const label = memberDisplayLabel(member);

  return (
    <li className="group flex items-center justify-between gap-2 rounded px-1 py-1 hover:bg-[var(--sl-canvas-hover)]">
      <div className="flex min-w-0 items-center gap-2">
        <div className="relative h-6 w-6 shrink-0">
          {member.avatarUrl ? (
            <img src={member.avatarUrl} alt={label} className="h-6 w-6 rounded object-cover" />
          ) : (
            <div className="flex h-6 w-6 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[10px] font-semibold text-[var(--sl-text-primary)]">
              {initialsFrom(label)}
            </div>
          )}
          <span
            className={`absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-[var(--sl-canvas-bg)] ${
              online ? "bg-[var(--sl-presence-online)]" : "bg-[var(--sl-text-muted)]/40"
            }`}
          />
        </div>
        <p className="min-w-0 truncate text-xs font-medium text-[var(--sl-text-primary)]">
          {label}
          {isSelf && (
            <span className="ml-1 text-[10px] font-normal text-[var(--sl-text-muted)]">(you)</span>
          )}
          {member.isBot && (
            <span className="ml-1 rounded bg-[var(--sl-badge-bg)] px-1 py-0.5 text-[9px] font-semibold text-[var(--sl-text-muted)]">
              BOT
            </span>
          )}
        </p>
      </div>
      {!isSelf && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onKick(member)}
          title={`Remove ${label}`}
          className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)] group-hover:opacity-100 disabled:opacity-50"
        >
          {kickingThis ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <UserMinus className="h-3 w-3" />
          )}
        </button>
      )}
    </li>
  );
}
