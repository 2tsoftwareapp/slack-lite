import { cancelAsyncActions, idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { MessagePage } from "@/types";
import { createMessageMutations } from "./messageMutations";
import type { AppSliceCreator, MessagingSlice } from "./types";

const MAX_CHANNEL_CACHE = 15;
const LAST_CHANNEL_STORAGE_KEY = "slacklite:last-channel-by-workspace";
const channelPageCache = new Map<string, MessagePage>();

function loadLastChannelMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LAST_CHANNEL_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveLastChannelMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(LAST_CHANNEL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors.
  }
}

export function patchCachedChannelMessages(
  workspaceId: string,
  channelId: string,
  updater: (messages: MessagePage["messages"]) => MessagePage["messages"],
): void {
  const key = `${workspaceId}:${channelId}`;
  const cached = channelPageCache.get(key);
  if (cached) channelPageCache.set(key, { ...cached, messages: updater(cached.messages) });
}

function setCachedPage(key: string, page: MessagePage): void {
  channelPageCache.delete(key);
  channelPageCache.set(key, page);
  if (channelPageCache.size > MAX_CHANNEL_CACHE) {
    const oldest = channelPageCache.keys().next().value;
    if (oldest) channelPageCache.delete(oldest);
  }
}

export const createMessagingSlice: AppSliceCreator<MessagingSlice> = (set, get) => ({
  conversations: [],
  conversationsReq: idleState(),
  loadingConversations: false,
  activeChannelId: null,
  lastChannelByWorkspace: loadLastChannelMap(),
  messages: [],
  messagesCursor: null,
  messagesHasMore: false,
  messagesHasNewer: false,
  messagesFromCache: false,
  messagesReq: idleState(),
  loadMoreReq: idleState(),
  sendReq: idleState(),
  loadingMessages: false,
  sendingMessage: false,
  messageError: null,

  loadConversations: async (workspaceId, forceRefresh = false) => {
    const result = await runAsyncAction({
      key: "conversations",
      mode: "latest",
      timeoutMs: 30_000,
      onStart: (conversationsReq) =>
        set({ conversationsReq, loadingConversations: true, messageError: null }),
      task: () => tauriApi.listConversations(workspaceId, forceRefresh),
      onSuccess: (conversations, conversationsReq) => {
        if (get().activeWorkspaceId !== workspaceId) return;
        const candidate = get().activeChannelId ?? get().lastChannelByWorkspace[workspaceId] ?? null;
        const stillPresent = candidate ? conversations.some((c) => c.id === candidate) : false;
        const preferred =
          conversations.find((c) => c.isMember && c.name.toLowerCase() === "general") ??
          conversations.find((c) => c.isMember) ??
          conversations[0] ??
          null;

        set({
          conversations,
          conversationsReq,
          loadingConversations: false,
          activeChannelId: stillPresent ? candidate : (preferred?.id ?? null),
        });
      },
      onError: (err, conversationsReq) => {
        if (get().activeWorkspaceId !== workspaceId) return;
        set({ conversationsReq, loadingConversations: false, messageError: err });
        if (err.code === "session_expired" || err.code === "dbsc_cookie_invalid") {
          void get().validateActiveSession();
        }
      },
    });

    if (result.ok && get().activeWorkspaceId === workspaceId) {
      const nextChannelId = get().activeChannelId;
      void get().loadDrafts(workspaceId);
      if (nextChannelId) await get().selectChannel(nextChannelId, forceRefresh);
      void get().refreshMetrics();
    }
  },

  selectChannel: async (channelId, forceRefresh = false) => {
    const workspaceId = get().activeWorkspaceId;
    if (!workspaceId) return;

    get().trackRecentPlace(channelId);
    get().pushNavHistory(channelId);
    const switchingChannel = get().activeChannelId !== channelId;
    if (switchingChannel) {
      cancelAsyncActions("messages:more", "thread");
    }

    const cacheKey = `${workspaceId}:${channelId}`;
    const cached = !forceRefresh ? channelPageCache.get(cacheKey) : undefined;

    const result = await runAsyncAction({
      key: "messages",
      mode: "latest",
      timeoutMs: 30_000,
      onStart: (messagesReq) =>
        set((state) => {
          const nextLastChannel = { ...state.lastChannelByWorkspace, [workspaceId]: channelId };
          saveLastChannelMap(nextLastChannel);
          return {
            activePanel: "messages",
            searchOpen: false,
            searchInlineOpen: false,
            railView: "home",
            homeSubView: "channel",
            activeChannelId: channelId,
            lastChannelByWorkspace: nextLastChannel,
            ...(switchingChannel
              ? {
                  messages: cached ? cached.messages : [],
                  messagesCursor: cached ? cached.nextCursor : null,
                  messagesHasMore: cached ? cached.hasMore : false,
                  messagesHasNewer: cached ? Boolean(cached.hasNewer) : false,
                  messagesFromCache: Boolean(cached),
                  loadMoreReq: idleState(),
                  activeThreadTs: null,
                  threadMessages: [],
                  threadReq: idleState(),
                  loadingThread: false,
                  highlightedMessageTs: null,
                  highlightQuery: "",
                }
              : {}),
            messagesReq,
            loadingMessages: !cached,
            messageError: null,
            conversations: state.conversations.map((c) =>
              c.id === channelId ? { ...c, hasUnreads: false, mentionCount: 0 } : c,
            ),
          };
        }),
      task: () => tauriApi.getMessages(workspaceId, channelId, { limit: 50, forceRefresh }),
      onSuccess: (page, messagesReq) => {
        setCachedPage(cacheKey, page);
        if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) return;
        set({
          messages: page.messages,
          messagesCursor: page.nextCursor,
          messagesHasMore: page.hasMore,
          messagesHasNewer: Boolean(page.hasNewer),
          messagesFromCache: page.fromCache,
          messagesReq,
          loadingMessages: false,
        });
      },
      onError: (err, messagesReq) => {
        if (get().activeWorkspaceId !== workspaceId || get().activeChannelId !== channelId) return;
        set({ messagesReq, loadingMessages: false, messageError: err });
        if (err.code === "session_expired" || err.code === "dbsc_cookie_invalid") {
          void get().validateActiveSession();
        }
      },
    });

    if (result.ok) void get().refreshMetrics();
  },

  loadMoreMessages: async () => {
    const { activeWorkspaceId, activeChannelId, messagesCursor } = get();
    if (!activeWorkspaceId || !activeChannelId || !messagesCursor) return;

    const result = await runAsyncAction({
      key: "messages:more",
      mode: "drop",
      timeoutMs: 30_000,
      onStart: (loadMoreReq) => set({ loadMoreReq }),
      task: () =>
        tauriApi.getMessages(activeWorkspaceId, activeChannelId, {
          cursor: messagesCursor,
          limit: 50,
          forceRefresh: true,
        }),
      onSuccess: (older, loadMoreReq) => {
        if (
          get().activeWorkspaceId !== activeWorkspaceId ||
          get().activeChannelId !== activeChannelId
        ) {
          return;
        }
        set((state) => {
          const existingTs = new Set(state.messages.map((m) => m.ts));
          return {
            messages: [
              ...older.messages.filter((m) => !existingTs.has(m.ts)),
              ...state.messages,
            ],
            messagesCursor: older.nextCursor,
            messagesHasMore: older.hasMore,
            messagesFromCache: false,
            loadMoreReq,
          };
        });
      },
      onError: (err, loadMoreReq) => {
        if (
          get().activeWorkspaceId !== activeWorkspaceId ||
          get().activeChannelId !== activeChannelId
        ) {
          return;
        }
        set({ loadMoreReq, messageError: err });
      },
    });

    if (result.ok) void get().refreshMetrics();
  },

  ...createMessageMutations(set, get),
});
