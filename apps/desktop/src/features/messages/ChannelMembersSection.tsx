import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, UserPlus, Users } from "lucide-react";
import { Activity, useEffect, useMemo, useState } from "react";
import { queryKeys } from "@/lib/queryClient";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation, WorkspaceUser } from "@/types";
import { ChannelMemberInviteBox } from "./ChannelMemberInviteBox";
import { ChannelMemberRow, memberDisplayLabel } from "./ChannelMemberRow";

interface ChannelMembersSectionProps {
  channel: Conversation;
}

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

/** Displays channel members with live presence, Activity-preserved invite picker, and removal. */
export function ChannelMembersSection({ channel }: ChannelMembersSectionProps) {
  const qc = useQueryClient();
  const activeWorkspace = useAppStore((s) =>
    s.workspaces.find((w) => w.id === channel.workspaceId),
  );
  const presenceByUser = useRealtimeStore((s) => s.presenceByUser);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isChannel =
    channel.conversationType === "public_channel" || channel.conversationType === "private_channel";

  useEffect(() => {
    setInviteOpen(false);
    setError(null);
  }, [channel.workspaceId, channel.id]);

  const syncMemberCount = (count: number) => {
    useAppStore.setState((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === channel.id ? { ...c, numMembers: count } : c,
      ),
    }));
  };

  const membersQuery = useQuery({
    queryKey: queryKeys.channelMembers(channel.workspaceId, channel.id),
    queryFn: async () => {
      const list = await tauriApi.listChannelMembers(channel.workspaceId, channel.id);
      syncMemberCount(list.length);
      return list;
    },
    enabled: isChannel,
  });

  const usersQuery = useQuery({
    queryKey: queryKeys.workspaceUsers(channel.workspaceId),
    queryFn: () => tauriApi.listWorkspaceUsers(channel.workspaceId),
    enabled: isChannel && inviteOpen,
  });

  const members = membersQuery.data ?? [];
  const memberIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);

  const inviteMutation = useMutation({
    mutationFn: async (user: WorkspaceUser) => {
      await tauriApi.inviteChannelMembers(channel.workspaceId, channel.id, [user.id]);
      return user;
    },
    onSuccess: (user) => {
      setError(null);
      qc.setQueryData<WorkspaceUser[]>(
        queryKeys.channelMembers(channel.workspaceId, channel.id),
        (prev) => {
          const next = [...(prev ?? []), user].sort(
            (a, b) =>
              Number(a.isBot) - Number(b.isBot) ||
              memberDisplayLabel(a).localeCompare(memberDisplayLabel(b)),
          );
          syncMemberCount(next.length);
          return next;
        },
      );
    },
    onError: (err) => setError(errMsg(err, "Could not invite user")),
  });

  const kickMutation = useMutation({
    mutationFn: async (user: WorkspaceUser) => {
      await tauriApi.kickChannelMember(channel.workspaceId, channel.id, user.id);
      return user.id;
    },
    onSuccess: (removedId) => {
      setError(null);
      qc.setQueryData<WorkspaceUser[]>(
        queryKeys.channelMembers(channel.workspaceId, channel.id),
        (prev) => {
          const next = (prev ?? []).filter((m) => m.id !== removedId);
          syncMemberCount(next.length);
          return next;
        },
      );
    },
    onError: (err) => setError(errMsg(err, "Could not remove member")),
  });

  if (!isChannel) return null;

  const busyUserId = inviteMutation.isPending
    ? (inviteMutation.variables?.id ?? null)
    : kickMutation.isPending
      ? (kickMutation.variables?.id ?? null)
      : null;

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
            disabled={membersQuery.isFetching}
            onClick={() => void membersQuery.refetch()}
            title="Refresh members"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${membersQuery.isFetching ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setInviteOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-canvas-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <UserPlus className="h-3 w-3" />
            {inviteOpen ? "Done" : "Invite"}
          </button>
        </div>
      </div>

      <Activity mode={inviteOpen ? "visible" : "hidden"}>
        <ChannelMemberInviteBox
          workspaceUsers={usersQuery.data ?? []}
          memberIds={memberIds}
          loadingUsers={usersQuery.isFetching}
          busyUserId={busyUserId}
          onInvite={(user) => inviteMutation.mutate(user)}
        />
      </Activity>

      {error && <p className="text-[11px] text-[var(--sl-danger-text)]">{error}</p>}

      {membersQuery.isFetching && members.length === 0 ? (
        <div className="flex items-center justify-center gap-1.5 py-3 text-[11px] text-[var(--sl-text-muted)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading members…
        </div>
      ) : (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
          {members.map((member) => (
            <ChannelMemberRow
              key={member.id}
              member={member}
              isSelf={activeWorkspace?.userId === member.id}
              online={presenceByUser[member.id] === "active"}
              busy={busyUserId !== null}
              kickingThis={kickMutation.isPending && kickMutation.variables?.id === member.id}
              onKick={(m) => kickMutation.mutate(m)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
