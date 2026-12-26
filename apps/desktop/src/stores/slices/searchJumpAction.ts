import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppStore, SearchSlice } from "./types";

type StoreSet = (
  partial: Partial<AppStore> | ((state: AppStore) => Partial<AppStore>),
) => void;
type StoreGet = () => AppStore;

/**
 * Jumps directly to a message from search by loading a centered window around `ts`
 * (`get_messages_around`) — instant even in huge channels or >90-day local archive.
 */
export function createOpenSearchHitAction(
  set: StoreSet,
  get: StoreGet,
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
