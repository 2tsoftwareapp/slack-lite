import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppStoreGet, AppStoreSet, SearchSlice } from "./types";

/**
 * Jumps directly to a message from search by loading a centered window around `ts`
 * (`get_messages_around`) — instant even in huge channels or >90-day local archive.
 */
export function createOpenSearchHitAction(
  set: AppStoreSet,
  get: AppStoreGet,
): SearchSlice["openSearchHit"] {
  return async (channelId, ts, threadTs) => {
    const workspaceId = get().activeWorkspaceId;
    if (!workspaceId) return;
    const highlightQuery = get().searchQuery.trim();
    const targetTs = threadTs && threadTs !== ts ? threadTs : ts;
    const alreadyLoaded =
      get().activeChannelId === channelId && get().messages.some((m) => m.ts === targetTs);

    if (alreadyLoaded) {
      set({
        searchInlineOpen: false,
        searchOpen: false,
        activePanel: "messages",
        highlightedMessageTs: ts,
        highlightQuery,
        focusMessageTs: targetTs,
      });
      if (threadTs && threadTs !== ts) void get().openThread(threadTs);
      return;
    }

    cancelAsyncActions("messages:more", "thread");
    get().trackRecentPlace(channelId);

    const result = await runAsyncAction({
      key: "messages",
      mode: "latest",
      timeoutMs: 25_000,
      onStart: (messagesReq) =>
        set((state) => ({
          searchInlineOpen: false,
          searchOpen: false,
          activePanel: "messages",
          activeChannelId: channelId,
          lastChannelByWorkspace: { ...state.lastChannelByWorkspace, [workspaceId]: channelId },
          messages: [],
          messagesCursor: null,
          messagesHasMore: false,
          messagesHasNewer: false,
          loadMoreReq: idleState(),
          activeThreadTs: null,
          threadMessages: [],
          threadReq: idleState(),
          loadingThread: false,
          messagesReq,
          loadingMessages: true,
          messageError: null,
          highlightedMessageTs: ts,
          highlightQuery,
        })),
      task: () => tauriApi.getMessagesAround(workspaceId, channelId, targetTs, 50),
      onSuccess: (page, messagesReq) => {
        if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) return;
        set({
          messages: page.messages,
          messagesCursor: page.nextCursor,
          messagesHasMore: page.hasMore,
          messagesHasNewer: Boolean(page.hasNewer),
          messagesFromCache: page.fromCache,
          messagesReq,
          loadingMessages: false,
          highlightedMessageTs: ts,
          highlightQuery,
          focusMessageTs: targetTs,
        });
      },
      onError: (err, messagesReq) => {
        if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) return;
        set({ messagesReq, loadingMessages: false, messageError: err });
      },
    });

    if (result.ok && threadTs && threadTs !== ts && get().activeChannelId === channelId) {
      void get().openThread(threadTs);
    }
  };
}

/**
 * Jumps directly to any date in channel history (today/latest, specific date, or the very beginning)
 * using `get_messages_around` across both live Slack history and local >90-day SQLite archive.
 */
export function createJumpToDateAction(
  set: AppStoreSet,
  get: AppStoreGet,
): SearchSlice["jumpToDate"] {
  return async (channelId, target) => {
    const workspaceId = get().activeWorkspaceId;
    if (!workspaceId) return;
    if (target.kind === "latest") {
      await get().selectChannel(channelId, true);
      return;
    }

    const targetTs = target.kind === "beginning" ? "0.000000" : `${target.unixSecs}.000000`;
    cancelAsyncActions("messages:more", "thread");

    await runAsyncAction({
      key: "messages",
      mode: "latest",
      timeoutMs: 25_000,
      onStart: (messagesReq) => set({ messagesReq, loadingMessages: true, messageError: null }),
      task: () => tauriApi.getMessagesAround(workspaceId, channelId, targetTs, 50),
      onSuccess: (page, messagesReq) => {
        if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) return;
        const focusMsg =
          target.kind === "beginning"
            ? page.messages[0]
            : (page.messages.find((m) => Number(m.ts) >= target.unixSecs) ??
              page.messages[page.messages.length - 1]);
        set({
          messages: page.messages,
          messagesCursor: page.nextCursor,
          messagesHasMore: page.hasMore,
          messagesHasNewer: Boolean(page.hasNewer),
          messagesFromCache: page.fromCache,
          messagesReq,
          loadingMessages: false,
          highlightedMessageTs: focusMsg?.ts ?? null,
          highlightQuery: "",
          focusMessageTs: focusMsg?.ts ?? null,
        });
      },
      onError: (err, messagesReq) => {
        if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) return;
        set({ messagesReq, loadingMessages: false, messageError: err });
      },
    });
  };
}
