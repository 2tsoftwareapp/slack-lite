import { normalizeCommandError, tauriApi } from "@/services/tauri";
import type { AppSliceCreator, MessagingSlice } from "./types";

export const createMessagingSlice: AppSliceCreator<MessagingSlice> = (set, get) => ({
  conversations: [],
  loadingConversations: false,
  activeChannelId: null,
  lastChannelByWorkspace: {},
  messages: [],
  messagesCursor: null,
  messagesHasMore: false,
  messagesFromCache: false,
  loadingMessages: false,
  sendingMessage: false,
  messageError: null,

  activeThreadTs: null,
  threadMessages: [],
  loadingThread: false,
  searchOpen: false,
  searchQuery: "",
  searchResults: [],
  searching: false,

  loadConversations: async (workspaceId, forceRefresh = false) => {
    set({ loadingConversations: true, messageError: null });
    try {
      const conversations = await tauriApi.listConversations(workspaceId, forceRefresh);
      const currentChannel = get().activeChannelId;
      const rememberedChannel = get().lastChannelByWorkspace[workspaceId] ?? null;
      const candidateChannel = currentChannel ?? rememberedChannel;
      const stillPresent = candidateChannel
        ? conversations.some((c) => c.id === candidateChannel)
        : false;
      const preferredDefault =
        conversations.find((c) => c.isMember && c.name.toLowerCase() === "general") ??
        conversations.find((c) => c.isMember) ??
        conversations[0] ??
        null;
      const nextChannelId = stillPresent ? candidateChannel : (preferredDefault?.id ?? null);

      set({
        conversations,
        loadingConversations: false,
        activeChannelId: nextChannelId,
      });

      if (nextChannelId) {
        await get().selectChannel(nextChannelId, forceRefresh);
      }
      void get().refreshMetrics();
    } catch (err) {
      const normalized = normalizeCommandError(err);
      set({ loadingConversations: false, messageError: normalized });
      if (normalized.code === "session_expired") {
        void get().validateActiveSession();
      }
    }
  },

  selectChannel: async (channelId, forceRefresh = false) => {
    const workspaceId = get().activeWorkspaceId;
    if (!workspaceId) return;

    set((state) => ({
      activeChannelId: channelId,
      lastChannelByWorkspace: {
        ...state.lastChannelByWorkspace,
        [workspaceId]: channelId,
      },
      loadingMessages: true,
      messageError: null,
      activeThreadTs: null,
      threadMessages: [],
      conversations: state.conversations.map((c) =>
        c.id === channelId ? { ...c, hasUnreads: false, mentionCount: 0 } : c,
      ),
    }));

    try {
      const page = await tauriApi.getMessages(workspaceId, channelId, {
        limit: 50,
        forceRefresh,
      });
      set({
        messages: page.messages,
        messagesCursor: page.nextCursor,
        messagesHasMore: page.hasMore,
        messagesFromCache: page.fromCache,
        loadingMessages: false,
      });
      void get().refreshMetrics();
    } catch (err) {
      const normalized = normalizeCommandError(err);
      set({ loadingMessages: false, messageError: normalized });
      if (normalized.code === "session_expired") {
        void get().validateActiveSession();
      }
    }
  },

  loadMoreMessages: async () => {
    const { activeWorkspaceId, activeChannelId, messagesCursor, messages } = get();
    if (!activeWorkspaceId || !activeChannelId || !messagesCursor) return;

    set({ loadingMessages: true });
    try {
      const older = await tauriApi.getMessages(activeWorkspaceId, activeChannelId, {
        cursor: messagesCursor,
        limit: 50,
        forceRefresh: true,
      });
      const existingTs = new Set(messages.map((m) => m.ts));
      const merged = [
        ...older.messages.filter((m) => !existingTs.has(m.ts)),
        ...messages,
      ];
      set({
        messages: merged,
        messagesCursor: older.nextCursor,
        messagesHasMore: older.hasMore,
        messagesFromCache: false,
        loadingMessages: false,
      });
      void get().refreshMetrics();
    } catch (err) {
      set({ loadingMessages: false, messageError: normalizeCommandError(err) });
    }
  },

  sendMessage: async (text, threadTs) => {
    const { activeWorkspaceId, activeChannelId } = get();
    const trimmed = text.trim();
    if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;

    set({ sendingMessage: true, messageError: null });
    try {
      const created = await tauriApi.sendMessage(
        activeWorkspaceId,
        activeChannelId,
        trimmed,
        threadTs,
      );
      if (threadTs) {
        set((state) => ({
          threadMessages: [...state.threadMessages, created],
          sendingMessage: false,
        }));
      } else {
        set((state) => ({
          messages: [...state.messages, created],
          sendingMessage: false,
        }));
      }
      void get().refreshMetrics();
      return true;
    } catch (err) {
      set({ sendingMessage: false, messageError: normalizeCommandError(err) });
      return false;
    }
  },

  editMessage: async (ts, text) => {
    const { activeWorkspaceId, activeChannelId } = get();
    const trimmed = text.trim();
    if (!activeWorkspaceId || !activeChannelId || !trimmed) return false;
    try {
      const updated = await tauriApi.editMessage(activeWorkspaceId, activeChannelId, ts, trimmed);
      set((state) => ({
        messages: state.messages.map((m) =>
          m.ts === ts ? { ...m, text: updated.text, editedTs: updated.editedTs ?? ts } : m,
        ),
      }));
      return true;
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
      return false;
    }
  },

  deleteMessage: async (ts) => {
    const { activeWorkspaceId, activeChannelId } = get();
    if (!activeWorkspaceId || !activeChannelId) return;
    try {
      await tauriApi.deleteMessage(activeWorkspaceId, activeChannelId, ts);
      set((state) => ({ messages: state.messages.filter((m) => m.ts !== ts) }));
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
    }
  },

  addReaction: async (ts, name) => {
    const { activeWorkspaceId, activeChannelId } = get();
    if (!activeWorkspaceId || !activeChannelId) return;
    try {
      await tauriApi.addReaction(activeWorkspaceId, activeChannelId, ts, name);
      await get().selectChannel(activeChannelId, true);
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
    }
  },

  openThread: async (threadTs) => {
    const { activeWorkspaceId, activeChannelId } = get();
    if (!activeWorkspaceId || !activeChannelId) return;
    set({ activeThreadTs: threadTs, loadingThread: true, threadMessages: [] });
    try {
      const page = await tauriApi.getThread(activeWorkspaceId, activeChannelId, threadTs);
      set({ threadMessages: page.messages, loadingThread: false });
    } catch (err) {
      set({ loadingThread: false, messageError: normalizeCommandError(err) });
    }
  },

  closeThread: () => set({ activeThreadTs: null, threadMessages: [] }),

  setSearchOpen: (open) =>
    set({
      searchOpen: open,
      ...(open ? {} : { searchQuery: "", searchResults: [] }),
    }),

  runSearch: async (query) => {
    const { activeWorkspaceId } = get();
    set({ searchQuery: query });
    if (!activeWorkspaceId || !query.trim()) {
      set({ searchResults: [], searching: false });
      return;
    }
    set({ searching: true });
    try {
      const results = await tauriApi.searchMessages(activeWorkspaceId, query.trim());
      set({ searchResults: results, searching: false });
    } catch (err) {
      set({ searching: false, messageError: normalizeCommandError(err) });
    }
  },
});
