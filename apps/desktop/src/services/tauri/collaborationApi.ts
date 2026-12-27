import type { CanvasDocument, SlackListBoard, SlackListItem } from "@/types";
import { invokeRust } from "./invoke";

export const collaborationApi = {
  listChannelLists: (workspaceId: string, channelId: string) =>
    invokeRust<SlackListBoard[]>(
      "list_channel_lists",
      { workspaceId, channelId },
      { silent: true },
    ),

  upsertListItem: (workspaceId: string, listId: string, item: SlackListItem) =>
    invokeRust<SlackListItem>("upsert_list_item", { workspaceId, listId, item }, { silent: true }),

  deleteListItem: (workspaceId: string, listId: string, itemId: string) =>
    invokeRust<void>("delete_list_item", { workspaceId, listId, itemId }, { silent: true }),

  listChannelCanvases: (workspaceId: string, channelId: string) =>
    invokeRust<CanvasDocument[]>(
      "list_channel_canvases",
      { workspaceId, channelId },
      { silent: true },
    ),

  getChannelCanvas: (workspaceId: string, channelId: string) =>
    invokeRust<CanvasDocument | null>("get_channel_canvas", { workspaceId, channelId }),

  saveChannelCanvas: (params: {
    workspaceId: string;
    channelId: string;
    canvasId?: string | null;
    title: string;
    markdown: string;
  }) =>
    invokeRust<CanvasDocument>("save_channel_canvas", {
      ...params,
      canvasId: params.canvasId ?? null,
    }),
};
