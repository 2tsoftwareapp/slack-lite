import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Cloud,
  HardDrive,
  Kanban,
  Loader2,
  RefreshCw,
  Search,
  TableProperties,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/components/ui";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { SlackListBoard, SlackListItem, SlackListStatus } from "@/types";
import { ListAddItemForm } from "./ListAddItemForm";
import { ListBoardView } from "./ListBoardView";
import { ListTableView } from "./ListTableView";
import {
  createDefaultBoard,
  filterListItems,
  LIST_STATUSES,
  loadLocalLists,
  saveLocalLists,
} from "./listsStore";

interface ChannelListsTabProps {
  workspaceId: string;
  channelId: string;
  channelLabel: string;
}

/** Slack Lists tab with Table & Kanban Board views, status filters, and TanStack Query sync. */
export function ChannelListsTab({ workspaceId, channelId, channelLabel }: ChannelListsTabProps) {
  const qc = useQueryClient();
  const [view, setView] = useState<{
    layout: "table" | "board";
    statusFilter: SlackListStatus | "all";
    search: string;
    activeBoardId: string | null;
  }>({ layout: "table", statusFilter: "all", search: "", activeBoardId: null });

  const listsQuery = useQuery<SlackListBoard[]>({
    queryKey: queryKeys.channelLists(workspaceId, channelId),
    queryFn: async () => {
      const local = loadLocalLists(workspaceId, channelId);
      try {
        const remote = await tauriApi.listChannelLists(workspaceId, channelId);
        if (Array.isArray(remote) && remote.length > 0) {
          saveLocalLists(workspaceId, channelId, remote);
          return remote;
        }
      } catch {
        // Fall back to local boards.
      }
      return local.length > 0 ? local : [createDefaultBoard(channelId, channelLabel)];
    },
    staleTime: 60_000,
    retry: false,
  });

  const boards = listsQuery.data ?? [createDefaultBoard(channelId, channelLabel)];
  const activeBoard = boards.find((b) => b.id === view.activeBoardId) ?? boards[0];

  const updateBoardItems = (nextItems: SlackListItem[]) => {
    const updatedBoard: SlackListBoard = {
      ...activeBoard,
      items: nextItems,
      updatedAt: Math.floor(Date.now() / 1000),
    };
    const nextBoards = boards.map((b) => (b.id === updatedBoard.id ? updatedBoard : b));
    saveLocalLists(workspaceId, channelId, nextBoards);
    qc.setQueryData(queryKeys.channelLists(workspaceId, channelId), nextBoards);
  };

  const upsertMutation = useMutation({
    mutationFn: (item: SlackListItem) => tauriApi.upsertListItem(workspaceId, activeBoard.id, item),
    onMutate: (item) => {
      const exists = activeBoard.items.some((i) => i.id === item.id);
      const next = exists
        ? activeBoard.items.map((i) => (i.id === item.id ? item : i))
        : [item, ...activeBoard.items];
      updateBoardItems(next);
    },
    onSuccess: (saved, original) => {
      if (saved.id !== original.id) {
        updateBoardItems(activeBoard.items.map((i) => (i.id === original.id ? saved : i)));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => tauriApi.deleteListItem(workspaceId, activeBoard.id, itemId),
    onMutate: (itemId) => {
      updateBoardItems(activeBoard.items.filter((i) => i.id !== itemId));
    },
  });

  if (listsQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading lists…
      </div>
    );
  }

  const visibleItems = filterListItems(activeBoard.items, view.search, view.statusFilter);

  return (
    <div
      data-lists-view="true"
      className="flex flex-1 flex-col overflow-hidden bg-[var(--sl-canvas-bg)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sl-canvas-border)] px-6 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">{activeBoard.title}</h2>
          <span className="inline-flex items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10.5px] text-[var(--sl-text-muted)]">
            {activeBoard.remoteSynced ? (
              <Cloud className="h-3 w-3 text-[var(--sl-presence-online)]" />
            ) : (
              <HardDrive className="h-3 w-3" />
            )}
            {activeBoard.remoteSynced ? "Synced with Slack" : "Local board"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sl-text-muted)]" />
            <input
              data-list-search-input="true"
              value={view.search}
              onChange={(e) => setView((p) => ({ ...p, search: e.target.value }))}
              placeholder="Filter tasks…"
              className="w-40 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] py-1 pr-2 pl-7 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          </div>

          <div className="flex items-center rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-0.5">
            <button
              type="button"
              data-list-view-btn="table"
              onClick={() => setView((p) => ({ ...p, layout: "table" }))}
              className={cn(
                "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
                view.layout === "table"
                  ? "bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)] shadow-xs"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
              )}
            >
              <TableProperties className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              data-list-view-btn="board"
              onClick={() => setView((p) => ({ ...p, layout: "board" }))}
              className={cn(
                "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
                view.layout === "board"
                  ? "bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)] shadow-xs"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
          </div>

          <button
            type="button"
            title="Refresh lists from Slack"
            disabled={listsQuery.isFetching}
            onClick={() => void listsQuery.refetch()}
            className="rounded-md border border-[var(--sl-canvas-border)] p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${listsQuery.isFetching ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
        <ListAddItemForm
          onAdd={(payload) =>
            upsertMutation.mutate({
              id: `local_item_${Date.now()}`,
              title: payload.title,
              status: payload.status,
              priority: payload.priority,
              assignee: payload.assignee,
              dueDate: payload.dueDate,
              completed: payload.status === "done",
              updatedAt: Math.floor(Date.now() / 1000),
            })
          }
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...LIST_STATUSES.map((s) => s.id)] as const).map((st) => {
            const label =
              st === "all"
                ? `All (${activeBoard.items.length})`
                : LIST_STATUSES.find((s) => s.id === st)?.label;
            return (
              <button
                key={st}
                type="button"
                data-list-filter-status={st}
                onClick={() => setView((p) => ({ ...p, statusFilter: st }))}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                  view.statusFilter === st
                    ? "border-[var(--sl-link)] bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)]"
                    : "border-[var(--sl-canvas-border)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        {view.layout === "table" ? (
          <ListTableView
            items={visibleItems}
            onUpdate={(item) => upsertMutation.mutate(item)}
            onDelete={(id) => deleteMutation.mutate(id)}
          />
        ) : (
          <ListBoardView
            items={visibleItems}
            onUpdate={(item) => upsertMutation.mutate(item)}
            onDelete={(id) => deleteMutation.mutate(id)}
          />
        )}
      </div>
    </div>
  );
}
