import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { CommandError, SlackListBoard, SlackListItem } from "@/types";
import { createDefaultBoard, loadLocalLists, replaceListItem, saveLocalLists } from "./listsStore";

type ListChange =
  | { boardId: string; id: string; item: SlackListItem }
  | { boardId: string; id: string; item?: undefined };

export function useChannelLists(workspaceId: string, channelId: string, channelLabel: string) {
  const qc = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  const key = queryKeys.channelLists(workspaceId, channelId);
  const pending = useIsMutating({ mutationKey: key }) > 0;
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const remote = await tauriApi.listChannelLists(workspaceId, channelId).catch(() => null);
      signal.throwIfAborted();
      if (remote?.length) {
        saveLocalLists(workspaceId, channelId, remote);
        return remote;
      }
      const local = loadLocalLists(workspaceId, channelId);
      return local.length > 0 ? local : [createDefaultBoard(channelId, channelLabel)];
    },
    enabled: !pending,
    staleTime: 60_000,
    retry: false,
  });

  const update = (change: ListChange, item?: SlackListItem, index?: number) =>
    qc.setQueryData<SlackListBoard[]>(key, (boards) =>
      boards?.map((board) =>
        board.id === change.boardId
          ? {
              ...board,
              items: replaceListItem(board.items, change.id, item, index),
              updatedAt: Math.floor(Date.now() / 1000),
            }
          : board,
      ),
    );

  const mutation = useMutation({
    mutationKey: key,
    mutationFn: async ({ boardId, id, item }: ListChange) => {
      if (item) return tauriApi.upsertListItem(workspaceId, boardId, item);
      await tauriApi.deleteListItem(workspaceId, boardId, id);
    },
    onMutate: async (change) => {
      setFailure(null);
      await qc.cancelQueries({ queryKey: key });
      const items =
        qc.getQueryData<SlackListBoard[]>(key)?.find((board) => board.id === change.boardId)
          ?.items ?? [];
      const index = items.findIndex((item) => item.id === change.id);
      update(change, change.item);
      return { item: items[index], index };
    },
    onSuccess: (saved, change) => {
      if (saved) update(change, saved);
      // Persist confirmed changes without saving other rows that are still optimistic.
      const boards = loadLocalLists(workspaceId, channelId);
      const base = boards.length > 0 ? boards : [createDefaultBoard(channelId, channelLabel)];
      saveLocalLists(
        workspaceId,
        channelId,
        base.map((board) =>
          board.id === change.boardId
            ? { ...board, items: replaceListItem(board.items, change.id, saved || undefined) }
            : board,
        ),
      );
    },
    onError: (error: CommandError, change, previous) => {
      if (previous) update(change, previous.item, previous.index);
      const action = change.item ? "save" : "delete";
      setFailure(`Could not ${action} the task. ${error.message}`);
    },
  });

  return { query, mutation, pending, failure };
}
