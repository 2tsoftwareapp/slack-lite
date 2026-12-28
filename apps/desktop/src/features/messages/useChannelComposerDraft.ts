import { runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

export function useChannelComposerDraft(workspaceId: string | null, channelId: string | null) {
  const initialDraft = useAppStore((s) => (channelId && s.drafts[channelId]) || "");
  const onDraftChange = (text: string) => {
    if (!workspaceId || !channelId) return;
    const store = useAppStore.getState();
    if (store.activeWorkspaceId === workspaceId) {
      void store.saveDraft(channelId, text);
    } else {
      // A composer can flush its draft after the active workspace changes.
      void runAsyncAction({
        key: `sidebar:draft:${workspaceId}:${channelId}`,
        mode: "queue",
        timeoutMs: 10_000,
        task: () => tauriApi.saveDraft(workspaceId, channelId, text),
        onStart: () => {},
        onSuccess: () => {},
        onError: (error) => console.error("Could not save draft for the previous workspace", error),
      });
    }
  };
  return { initialDraft, onDraftChange };
}
