import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { CanvasDocument } from "@/types";
import { loadLocalCanvases, mergeCanvases, saveLocalCanvases } from "./canvasStore";

/** Loads all canvases (including custom named Slack canvas tabs) for a conversation. */
export function useChannelCanvases(workspaceId: string | null, channelId: string | null) {
  return useQuery<CanvasDocument[]>({
    queryKey: queryKeys.channelCanvases(workspaceId ?? "", channelId ?? ""),
    enabled: Boolean(workspaceId && channelId),
    queryFn: async () => {
      if (!workspaceId || !channelId) return [];
      const local = loadLocalCanvases(workspaceId, channelId);
      try {
        const remote = await tauriApi.listChannelCanvases(workspaceId, channelId);
        if (Array.isArray(remote) && remote.length > 0) {
          const merged = mergeCanvases(remote, local);
          saveLocalCanvases(workspaceId, channelId, merged);
          return merged;
        }
      } catch {
        // Fallback to single-canvas command if list command is unavailable.
        try {
          const single = await tauriApi.getChannelCanvas(workspaceId, channelId);
          if (single) {
            const merged = mergeCanvases([single], local);
            saveLocalCanvases(workspaceId, channelId, merged);
            return merged;
          }
        } catch {
          // Ignore and return local cache.
        }
      }
      return local;
    },
    staleTime: 60_000,
    retry: false,
  });
}
