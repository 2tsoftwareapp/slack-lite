import { Activity, useEffect, useMemo, useState } from "react";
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

interface MembersPanelState {
  members: WorkspaceUser[];
  workspaceUsers: WorkspaceUser[];
  loading: boolean;
  loadingUsers: boolean;
  inviteOpen: boolean;
  busyUserId: string | null;
  error: string | null;
}

const INITIAL_STATE: MembersPanelState = {
  members: [],
  workspaceUsers: [],
  loading: false,
  loadingUsers: false,
  inviteOpen: false,
  busyUserId: null,
  error: null,
};

function userLabel(user: WorkspaceUser): string {
  return user.displayName?.trim() || user.realName?.trim() || user.username?.trim() || user.id;
}

function errorMessage(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

/** Displays channel members with live presence, Activity-preserved invite picker, and removal. */
export function ChannelMembersSection({ channel }: ChannelMembersSectionProps) {
  const activeWorkspace = useAppStore((s) =>
    s.workspaces.find((w) => w.id === channel.workspaceId),
  );
  const presenceByUser = useRealtimeStore((s) => s.presenceByUser);
  const [state, setState] = useState<MembersPanelState>(INITIAL_STATE);

  const isChannel =
    channel.conversationType === "public_channel" ||
    channel.conversationType === "private_channel";

  const syncMemberCount = (count: number) => {
    useAppStore.setState((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === channel.id ? { ...c, numMembers: count } : c,
      ),
    }));
  };

  const loadMembers = async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const list = await tauriApi.listChannelMembers(channel.workspaceId, channel.id);
      setState((prev) => ({ ...prev, members: list, loading: false }));
      syncMemberCount(list.length);
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage(err, "Could not load channel members"),
      }));
    }
  };

  useEffect(() => {
    if (!isChannel) return;
    setState((prev) => ({ ...prev, inviteOpen: false }));
    void loadMembers();
  }, [channel.workspaceId, channel.id, isChannel]);

  const toggleInvite = async () => {
    const nextOpen = !state.inviteOpen;
    setState((prev) => ({ ...prev, inviteOpen: nextOpen, error: null }));
    if (nextOpen && state.workspaceUsers.length === 0) {
      setState((prev) => ({ ...prev, loadingUsers: true }));
      try {
        const users = await tauriApi.listWorkspaceUsers(channel.workspaceId);
        setState((prev) => ({ ...prev, workspaceUsers: users, loadingUsers: false }));
      } catch (err) {
        setState((prev) => ({
          ...prev,
          loadingUsers: false,
          error: errorMessage(err, "Could not load workspace users"),
        }));
      }
    }
  };

  const memberIds = useMemo(() => new Set(state.members.map((m) => m.id)), [state.members]);

  if (!isChannel) return null;

  const handleInvite = async (user: WorkspaceUser) => {
    if (state.busyUserId) return;
    setState((prev) => ({ ...prev, busyUserId: user.id, error: null }));
    try {
      await tauriApi.inviteChannelMembers(channel.workspaceId, channel.id, [user.id]);
      const next = [...state.members, user].sort(
        (a, b) => Number(a.isBot) - Number(b.isBot) || userLabel(a).localeCompare(userLabel(b)),
      );
      setState((prev) => ({ ...prev, members: next, busyUserId: null }));
      syncMemberCount(next.length);
    } catch (err) {
      setState((prev) => ({
        ...prev,
        busyUserId: null,
        error: errorMessage(err, "Could not invite user"),
      }));
    }
  };

  const handleKick = async (user: WorkspaceUser) => {
    if (state.busyUserId) return;
    setState((prev) => ({ ...prev, busyUserId: user.id, error: null }));
    try {
      await tauriApi.kickChannelMember(channel.workspaceId, channel.id, user.id);
      const next = state.members.filter((m) => m.id !== user.id);
      setState((prev) => ({ ...prev, members: next, busyUserId: null }));
      syncMemberCount(next.length);
    } catch (err) {
      setState((prev) => ({
        ...prev,
        busyUserId: null,
        error: errorMessage(err, "Could not remove member"),
      }));
    }
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
          <Users className="h-3.5 w-3.5" />
          <span>Members ({state.members.length || channel.numMembers || 0})</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={state.loading}
            onClick={() => void loadMembers()}
            title="Refresh members"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${state.loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => void toggleInvite()}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-canvas-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <UserPlus className="h-3 w-3" />
            {state.inviteOpen ? "Done" : "Invite"}
          </button>
        </div>
      </div>

      <Activity mode={state.inviteOpen ? "visible" : "hidden"}>
        <ChannelMemberInviteBox
          workspaceUsers={state.workspaceUsers}
          memberIds={memberIds}
          loadingUsers={state.loadingUsers}
          busyUserId={state.busyUserId}
          onInvite={(user) => void handleInvite(user)}
        />
      </Activity>

      {state.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{state.error}</p>}

      {state.loading && state.members.length === 0 ? (
        <div className="flex items-center justify-center gap-1.5 py-3 text-[11px] text-[var(--sl-text-muted)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading members…
        </div>
      ) : (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
          {state.members.map((member) => {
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
                    disabled={state.busyUserId !== null}
                    onClick={() => void handleKick(member)}
                    title={`Remove ${label}`}
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)] group-hover:opacity-100 disabled:opacity-50"
                  >
                    {state.busyUserId === member.id ? (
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
