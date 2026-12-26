import { useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, UserMinus, UserPlus, Users } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation, WorkspaceUser } from "@/types";
import { ChannelMemberInviteBox } from "./ChannelMemberInviteBox";

interface ChannelMembersSectionProps {
  channel: Conversation;
}

function userLabel(user: WorkspaceUser): string {
  return user.displayName?.trim() || user.realName?.trim() || user.username?.trim() || user.id;
}

function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return fallback;
}

/** Displays channel members with live presence, inline user invite, and member removal. */
export function ChannelMembersSection({ channel }: ChannelMembersSectionProps) {
  const activeWorkspace = useAppStore((s) =>
    s.workspaces.find((w) => w.id === channel.workspaceId),
  );
  const presenceByUser = useRealtimeStore((s) => s.presenceByUser);

  const [members, setMembers] = useState<WorkspaceUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [workspaceUsers, setWorkspaceUsers] = useState<WorkspaceUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isChannel =
    channel.conversationType === "public_channel" ||
    channel.conversationType === "private_channel";

  const syncMemberCount = (count: number) => {
    useAppStore.setState((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === channel.id ? { ...c, numMembers: count } : c,
      ),
    }));
  };

  const loadMembers = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await tauriApi.listChannelMembers(channel.workspaceId, channel.id);
      setMembers(list);
      syncMemberCount(list.length);
    } catch (err) {
      setError(errorMessage(err, "Could not load channel members"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isChannel) return;
    setInviteOpen(false);
    void loadMembers();
  }, [channel.workspaceId, channel.id, isChannel]);

  const toggleInvite = async () => {
    const next = !inviteOpen;
    setInviteOpen(next);
    setError(null);
    if (next && workspaceUsers.length === 0) {
      setLoadingUsers(true);
      try {
        setWorkspaceUsers(await tauriApi.listWorkspaceUsers(channel.workspaceId));
      } catch (err) {
        setError(errorMessage(err, "Could not load workspace users"));
      } finally {
        setLoadingUsers(false);
      }
    }
  };

  const memberIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);

  if (!isChannel) return null;

  const handleInvite = async (user: WorkspaceUser) => {
    if (busyUserId) return;
    setBusyUserId(user.id);
    setError(null);
    try {
      await tauriApi.inviteChannelMembers(channel.workspaceId, channel.id, [user.id]);
      const next = [...members, user].sort(
        (a, b) => Number(a.isBot) - Number(b.isBot) || userLabel(a).localeCompare(userLabel(b)),
      );
      setMembers(next);
      syncMemberCount(next.length);
    } catch (err) {
      setError(errorMessage(err, "Could not invite user"));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleKick = async (user: WorkspaceUser) => {
    if (busyUserId) return;
    setBusyUserId(user.id);
    setError(null);
    try {
      await tauriApi.kickChannelMember(channel.workspaceId, channel.id, user.id);
      const next = members.filter((m) => m.id !== user.id);
      setMembers(next);
      syncMemberCount(next.length);
    } catch (err) {
      setError(errorMessage(err, "Could not remove member"));
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
          <Users className="h-3.5 w-3.5" />
          <span>Members ({members.length || channel.numMembers || 0})</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadMembers()}
            title="Refresh members"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => void toggleInvite()}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-canvas-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <UserPlus className="h-3 w-3" />
            {inviteOpen ? "Done" : "Invite"}
          </button>
        </div>
      </div>

      {inviteOpen && (
        <ChannelMemberInviteBox
          workspaceUsers={workspaceUsers}
          memberIds={memberIds}
          loadingUsers={loadingUsers}
          busyUserId={busyUserId}
          onInvite={(user) => void handleInvite(user)}
        />
      )}

      {error && <p className="text-[11px] text-[var(--sl-danger-text)]">{error}</p>}

      {loading && members.length === 0 ? (
        <div className="flex items-center justify-center gap-1.5 py-3 text-[11px] text-[var(--sl-text-muted)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading members…
        </div>
      ) : (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
          {members.map((member) => {
            const label = userLabel(member);
            const isSelf = activeWorkspace?.userId === member.id;
            const online = presenceByUser[member.id] === "active";
            return (
              <li
                key={member.id}
                className="group flex items-center justify-between gap-2 rounded px-1 py-1 hover:bg-[var(--sl-canvas-hover)]"
              >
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
                    disabled={busyUserId !== null}
                    onClick={() => void handleKick(member)}
                    title={`Remove ${label}`}
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)] group-hover:opacity-100 disabled:opacity-50"
                  >
                    {busyUserId === member.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <UserMinus className="h-3 w-3" />
                    )}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
