import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { useThreadFollowStore } from "@/lib/threadFollowStore";
import { tauriApi } from "@/services/tauri";
import type { AppSliceCreator, ThreadSearchSlice } from "./types";

export const createThreadSearchSlice: AppSliceCreator<ThreadSearchSlice> = (set, get) => ({
  activeThreadTs: null,
  threadMessages: [],
  threadReq: idleState(),
  loadingThread: false,

  openThread: async (threadTs) => {
    const { activeWorkspaceId, activeChannelId } = get();
    if (!activeWorkspaceId || !activeChannelId) return;

    await runAsyncAction({
      key: "thread",
      mode: "latest",
      timeoutMs: 25_000,
      onStart: (threadReq) =>
        set({ activeThreadTs: threadTs, threadMessages: [], threadReq, loadingThread: true }),
      task: () => tauriApi.getThread(activeWorkspaceId, activeChannelId, threadTs),
      onSuccess: (page, threadReq) => {
        const rootLatest = get().messages.find((m) => m.ts === threadTs)?.latestReplyTs;
        const pageLatest = page.messages[page.messages.length - 1]?.ts ?? threadTs;
        const seenTs =
          rootLatest && Number(rootLatest) > Number(pageLatest) ? rootLatest : pageLatest;
        useThreadFollowStore
          .getState()
          .markThreadSeen(activeWorkspaceId, activeChannelId, threadTs, seenTs);
        set({ threadMessages: page.messages, threadReq, loadingThread: false });
      },
      onError: (err, threadReq) =>
        set({ threadReq, loadingThread: false, messageError: err }),
    });
  },

  closeThread: () => {
    cancelAsyncActions("thread");
    set({
      activeThreadTs: null,
      threadMessages: [],
      threadReq: idleState(),
      loadingThread: false,
    });
  },
});
