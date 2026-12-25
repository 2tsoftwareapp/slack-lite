import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppSliceCreator, ThreadSearchSlice } from "./types";

export const createThreadSearchSlice: AppSliceCreator<ThreadSearchSlice> = (set, get) => ({
  activeThreadTs: null,
  threadMessages: [],
  threadReq: idleState(),
  loadingThread: false,
  searchOpen: false,
  searchQuery: "",
  searchResults: [],
  searchReq: idleState(),
  searching: false,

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
      onSuccess: (page, threadReq) =>
        set({ threadMessages: page.messages, threadReq, loadingThread: false }),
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

  setSearchOpen: (open) => {
    if (!open) cancelAsyncActions("search");
    set({
      searchOpen: open,
      ...(open
        ? {}
        : { searchQuery: "", searchResults: [], searchReq: idleState(), searching: false }),
    });
  },

  runSearch: async (query) => {
    const { activeWorkspaceId } = get();
    set({ searchQuery: query });
    if (!activeWorkspaceId || !query.trim()) {
      cancelAsyncActions("search");
      set({ searchResults: [], searchReq: idleState(), searching: false });
      return;
    }

    await runAsyncAction({
      key: "search",
      mode: "latest",
      timeoutMs: 25_000,
      onStart: (searchReq) => set({ searchReq, searching: true }),
      task: () => tauriApi.searchMessages(activeWorkspaceId, query.trim()),
      onSuccess: (results, searchReq) =>
        set({ searchResults: results, searchReq, searching: false }),
      onError: (err, searchReq) =>
        set({ searchReq, searching: false, messageError: err }),
    });
  },
});
