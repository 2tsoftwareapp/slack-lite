import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import {
  buildActivityItems,
  filterActivityItems,
  readActivityReadIds,
  saveActivityReadIds,
  type ActivityFilter,
  type ActivityItem,
} from "./activityFeed";
import { ActivityItemRow } from "./ActivityItemRow";

const FILTERS: ReadonlyArray<{ id: ActivityFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "mentions", label: "Mentions" },
  { id: "threads", label: "Threads" },
  { id: "reactions", label: "Reactions" },
  { id: "apps", label: "Apps" },
  { id: "invitations", label: "Invitations" },
];

export function ActivityView() {
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [unreadsOnly, setUnreadsOnly] = useState(false);
  const [readVersion, setReadVersion] = useState(0);

  const queryClient = useQueryClient();
  const {
    activeWorkspaceId,
    workspaces,
    conversations,
    messages,
    selectChannel,
    openSearchHit,
    markChannelRead,
  } = useAppStore();

  const ownUserId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId ?? null;

  const threadsQuery = useQuery({
    queryKey: ["activity-threads", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: () => tauriApi.listThreadsOverview(activeWorkspaceId!),
    staleTime: 60_000,
    retry: false,
  });

  const invitesQuery = useQuery({
    queryKey: ["activity-invites", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: () => tauriApi.listConnectInvites(activeWorkspaceId!),
    staleTime: 60_000,
    retry: false,
  });

  const respondInvite = useMutation({
    mutationFn: ({
      inviteId,
      channelName,
      accept,
    }: {
      inviteId: string;
      channelName: string;
      accept: boolean;
    }) =>
      accept
        ? tauriApi.acceptConnectInvite(activeWorkspaceId!, inviteId, channelName)
        : tauriApi.declineConnectInvite(activeWorkspaceId!, inviteId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["activity-invites", activeWorkspaceId] });
    },
  });

  const readIds = useMemo(
    () => (activeWorkspaceId ? readActivityReadIds(activeWorkspaceId) : new Set<string>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeWorkspaceId, readVersion],
  );

  const allItems = useMemo(
    () =>
      buildActivityItems({
        ownUserId,
        conversations,
        threads: threadsQuery.data ?? [],
        messages,
        invites: invitesQuery.data ?? [],
        readIds,
      }),
    [ownUserId, conversations, threadsQuery.data, messages, invitesQuery.data, readIds],
  );

  const visible = useMemo(
    () => filterActivityItems(allItems, filter, unreadsOnly),
    [allItems, filter, unreadsOnly],
  );
  const unreadCount = allItems.filter((i) => i.unread).length;

  const markIdsRead = (ids: string[]) => {
    if (!activeWorkspaceId || ids.length === 0) return;
    const next = new Set(readIds);
    for (const id of ids) next.add(id);
    saveActivityReadIds(activeWorkspaceId, next);
    setReadVersion((v) => v + 1);
  };

  const handleMarkAllRead = () => {
    markIdsRead(allItems.map((i) => i.id));
    for (const conv of conversations) {
      if (conv.mentionCount > 0 || conv.hasUnreads) {
        void markChannelRead(conv.id);
      }
    }
  };

  const handleOpenItem = (item: ActivityItem) => {
    markIdsRead([item.id]);
    if (item.channelId && item.messageTs) {
      void openSearchHit(item.channelId, item.messageTs, item.threadTs);
    } else if (item.channelId) {
      void selectChannel(item.channelId, false);
    }
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-6">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[var(--sl-link)]" />
          <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Activity</h1>
          {unreadCount > 0 && (
            <span
              data-activity-unread-count={unreadCount}
              className="rounded-full bg-[var(--sl-presence-error)] px-2 py-0.5 font-mono text-[10px] font-bold text-white"
            >
              {unreadCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--sl-text-secondary)] select-none">
            <input
              type="checkbox"
              data-activity-unreads-only="true"
              checked={unreadsOnly}
              onChange={(e) => setUnreadsOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[var(--sl-canvas-border)] accent-[var(--sl-link)]"
            />
            Unreads
          </label>
          <button
            type="button"
            data-activity-mark-all-read="true"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--sl-canvas-border)] px-6 pt-2">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          const count =
            f.id === "all"
              ? allItems.length
              : allItems.filter((i) => i.category === f.id).length;
          return (
            <button
              key={f.id}
              type="button"
              data-activity-filter={f.id}
              onClick={() => setFilter(f.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                  : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              <span>{f.label}</span>
              {count > 0 && (
                <span className="rounded-full bg-[var(--sl-badge-bg)] px-1.5 py-0.2 font-mono text-[10px]">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {visible.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            {unreadsOnly
              ? "You're all caught up! No unread activity items."
              : `No ${filter === "all" ? "activity" : filter} items right now.`}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-2.5">
            {visible.map((item) => (
              <ActivityItemRow
                key={item.id}
                item={item}
                onOpen={() => handleOpenItem(item)}
                onRespondInvite={(inviteId, channelName, accept) =>
                  respondInvite.mutate({ inviteId, channelName, accept })
                }
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
