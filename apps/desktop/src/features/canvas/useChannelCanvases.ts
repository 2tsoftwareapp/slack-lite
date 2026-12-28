import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { CanvasDocument } from "@/types";
import { loadLocalCanvases, mergeCanvases, saveLocalCanvases } from "./canvasStore";

/** Loads all canvases (including custom named Slack canvas tabs) for a conversation. */
export function useChannelCanvases(workspaceId: string | null, channelId: string | null) {
  const qc = useQueryClient();
  const queryKey = queryKeys.channelCanvases(workspaceId ?? "", channelId ?? "");
  return useQuery<CanvasDocument[]>({
    queryKey,
    enabled: Boolean(workspaceId && channelId),
    queryFn: async ({ signal }) => {
      if (!workspaceId || !channelId) return [];
      let remote: CanvasDocument[] = [];
      try {
        remote = await tauriApi.listChannelCanvases(workspaceId, channelId);
      } catch {
        // Older builds may only support the single-canvas command.
        signal.throwIfAborted();
        const single = await tauriApi.getChannelCanvas(workspaceId, channelId).catch(() => null);
        if (single) remote = [single];
      }
      signal.throwIfAborted();
      const local =
        qc.getQueryData<CanvasDocument[]>(queryKey) ?? loadLocalCanvases(workspaceId, channelId);
      const merged = mergeCanvases(remote, local);
      saveLocalCanvases(workspaceId, channelId, merged);
      return merged;
    },
    staleTime: 60_000,
    retry: false,
  });
}
