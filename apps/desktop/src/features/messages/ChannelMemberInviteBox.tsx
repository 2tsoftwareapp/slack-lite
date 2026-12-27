import { Loader2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { WorkspaceUser } from "@/types";

interface ChannelMemberInviteBoxProps {
  workspaceUsers: WorkspaceUser[];
  memberIds: Set<string>;
  loadingUsers: boolean;
  busyUserId: string | null;
  onInvite: (user: WorkspaceUser) => void;
}

function userLabel(user: WorkspaceUser): string {
  return user.displayName?.trim() || user.realName?.trim() || user.username?.trim() || user.id;
}

/** Inline searchable picker for inviting workspace members into a channel. */
export function ChannelMemberInviteBox({
  workspaceUsers,
  memberIds,
  loadingUsers,
  busyUserId,
  onInvite,
}: ChannelMemberInviteBoxProps) {
  const [query, setQuery] = useState("");

  const invitableUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workspaceUsers
      .filter((u) => !memberIds.has(u.id) && !u.isBot)
      .filter((u) => {
        if (!q) return true;
        return (
          userLabel(u).toLowerCase().includes(q) ||
          (u.username ?? "").toLowerCase().includes(q) ||
          (u.realName ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 20);
  }, [workspaceUsers, memberIds, query]);

  return (
    <div className="space-y-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-[var(--sl-text-muted)]" />
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people to add..."
          className="w-full rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1 pr-2 pl-6 text-[11px] text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
        />
      </div>
      {loadingUsers ? (
        <p className="py-2 text-center text-[11px] text-[var(--sl-text-muted)]">Loading people…</p>
      ) : invitableUsers.length === 0 ? (
        <p className="py-1.5 text-center text-[11px] text-[var(--sl-text-muted)]">
          No matching users to invite
        </p>
      ) : (
        <ul className="max-h-36 space-y-0.5 overflow-y-auto">
          {invitableUsers.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                disabled={busyUserId !== null}
                onClick={() => onInvite(u)}
                className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
              >
                <span className="truncate text-[11px] text-[var(--sl-text-primary)]">
                  {userLabel(u)}
                </span>
                {busyUserId === u.id ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[var(--sl-text-muted)]" />
                ) : (
                  <span className="shrink-0 text-[10px] font-medium text-[var(--sl-link)]">
                    Add
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
