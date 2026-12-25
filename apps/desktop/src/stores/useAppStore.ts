import { create } from "zustand";
import { normalizeCommandError, tauriApi } from "@/services/tauri";
import type {
  BrowserId,
  BrowserProfile,
  CommandError,
  Conversation,
  DetectedBrowser,
  ImportSessionResult,
  Message,
  RuntimeMetrics,
  SessionStatus,
  Workspace,
} from "@/types";

export type ActivePanel = "messages" | "import" | "settings";

interface AppStore {
  bootstrapped: boolean;
  activePanel: ActivePanel;

  // Browser session import state
  browsers: DetectedBrowser[];
  selectedBrowserId: BrowserId | null;
  profiles: BrowserProfile[];
  selectedProfileDir: string | null;
  loadingBrowsers: boolean;
  loadingProfiles: boolean;
  importing: boolean;
  webviewLoginPending: boolean;
  importError: CommandError | null;

  // Workspace & session state
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  sessionStatus: SessionStatus | null;

  // Conversations & messages state
  conversations: Conversation[];
  loadingConversations: boolean;
  activeChannelId: string | null;
  messages: Message[];
  messagesCursor: string | null;
  messagesHasMore: boolean;
  messagesFromCache: boolean;
  loadingMessages: boolean;
  sendingMessage: boolean;
  messageError: CommandError | null;

  // Thread & search drawers
  activeThreadTs: string | null;
  threadMessages: Message[];
  loadingThread: boolean;
  searchOpen: boolean;
  searchQuery: string;
  searchResults: Message[];
  searching: boolean;

  // Telemetry
  metrics: RuntimeMetrics | null;

  // Actions
  bootstrap: () => Promise<void>;
  setActivePanel: (panel: ActivePanel) => void;
  refreshBrowsers: () => Promise<void>;
  selectBrowser: (browserId: BrowserId) => Promise<void>;
  selectProfile: (profileDir: string) => void;
  importSelectedProfile: (consentGranted: boolean) => Promise<void>;
  startWebviewLogin: () => Promise<void>;
  handleWebviewImported: (result: ImportSessionResult) => Promise<void>;
  handleWebviewEnded: (timedOut: boolean) => void;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  validateActiveSession: () => Promise<void>;
  disconnectWorkspace: (workspaceId: string) => Promise<void>;
  loadConversations: (workspaceId: string, forceRefresh?: boolean) => Promise<void>;
  selectChannel: (channelId: string, forceRefresh?: boolean) => Promise<void>;
  loadMoreMessages: () => Promise<void>;
  sendMessage: (text: string, threadTs?: string) => Promise<boolean>;
  deleteMessage: (ts: string) => Promise<void>;
  addReaction: (ts: string, name: string) => Promise<void>;
  openThread: (threadTs: string) => Promise<void>;
  closeThread: () => void;
  setSearchOpen: (open: boolean) => void;
  runSearch: (query: string) => Promise<void>;
  refreshMetrics: () => Promise<void>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  bootstrapped: false,
  activePanel: "import",

  browsers: [],
  selectedBrowserId: null,
  profiles: [],
  selectedProfileDir: null,
  loadingBrowsers: false,
  loadingProfiles: false,
  importing: false,
  webviewLoginPending: false,
  importError: null,

  workspaces: [],
  activeWorkspaceId: null,
  sessionStatus: null,

  conversations: [],
  loadingConversations: false,
  activeChannelId: null,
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

  metrics: null,

  bootstrap: async () => {
    try {
      const workspaces = await tauriApi.listWorkspaces();
      const active = workspaces.find((w) => w.isActive) ?? workspaces[0] ?? null;

      set({
        workspaces,
        activeWorkspaceId: active?.id ?? null,
        activePanel: active ? "messages" : "import",
        bootstrapped: true,
      });

      void get().refreshMetrics();

      if (active) {
        await get().validateActiveSession();
        await get().loadConversations(active.id, false);
      } else {
        await get().refreshBrowsers();
      }
    } catch {
      set({ bootstrapped: true, activePanel: "import" });
      await get().refreshBrowsers();
    }
  },

  setActivePanel: (panel) => {
    set({ activePanel: panel, importError: null });
    if (panel === "import" && get().browsers.length === 0) {
      void get().refreshBrowsers();
    }
    if (panel === "settings") {
      void get().refreshMetrics();
    }
  },

  refreshBrowsers: async () => {
    set({ loadingBrowsers: true, importError: null });
    try {
      const browsers = await tauriApi.detectBrowsers();
      const nextId = browsers[0]?.id ?? null;
      set({ browsers, selectedBrowserId: nextId, loadingBrowsers: false });
      if (nextId) {
        await get().selectBrowser(nextId);
      } else {
        set({ profiles: [], selectedProfileDir: null });
      }
    } catch (err) {
      set({
        loadingBrowsers: false,
        importError: normalizeCommandError(err),
      });
    }
  },

  selectBrowser: async (browserId) => {
    set({
      selectedBrowserId: browserId,
      loadingProfiles: true,
      profiles: [],
      selectedProfileDir: null,
      importError: null,
    });
    try {
      const profiles = await tauriApi.listBrowserProfiles(browserId);
      const preferred =
        profiles.find((p) => (p.slackCookieCount ?? 0) > 0) ??
        profiles.find((p) => p.isLastUsed) ??
        profiles[0] ??
        null;
      set({
        profiles,
        selectedProfileDir: preferred?.dir ?? null,
        loadingProfiles: false,
      });
    } catch (err) {
      set({
        loadingProfiles: false,
        importError: normalizeCommandError(err),
      });
    }
  },

  selectProfile: (profileDir) => set({ selectedProfileDir: profileDir, importError: null }),

  importSelectedProfile: async (consentGranted) => {
    const { selectedBrowserId, selectedProfileDir } = get();
    if (!selectedBrowserId || !selectedProfileDir) return;

    set({ importing: true, importError: null });
    try {
      const result = await tauriApi.importSession(
        selectedBrowserId,
        selectedProfileDir,
        consentGranted,
      );
      await get().handleWebviewImported(result);
    } catch (err) {
      set({
        importing: false,
        importError: normalizeCommandError(err),
      });
    }
  },

  startWebviewLogin: async () => {
    set({ webviewLoginPending: true, importError: null });
    try {
      await tauriApi.startWebviewLogin();
    } catch (err) {
      set({
        webviewLoginPending: false,
        importError: normalizeCommandError(err),
      });
    }
  },

  handleWebviewImported: async (result) => {
    const activeId =
      result.activeWorkspaceId ??
      result.workspaces.find((w) => w.isActive)?.id ??
      result.workspaces[0]?.id ??
      null;

    set({
      importing: false,
      webviewLoginPending: false,
      importError: null,
      workspaces: result.workspaces,
      activeWorkspaceId: activeId,
      activePanel: "messages",
      conversations: [],
      activeChannelId: null,
      messages: [],
    });

    if (activeId) {
      await get().validateActiveSession();
      await get().loadConversations(activeId, true);
      await get().refreshMetrics();
    }
  },

  handleWebviewEnded: (timedOut) => {
    set({
      webviewLoginPending: false,
      importError: timedOut
        ? {
            code: "session_expired",
            message: "Sign-in window timed out before Slack authentication completed.",
            hint: "Try opening the Slack sign-in window again.",
            fallbackAvailable: true,
          }
        : null,
    });
  },

  selectWorkspace: async (workspaceId) => {
    try {
      await tauriApi.setActiveWorkspace(workspaceId);
      const workspaces = await tauriApi.listWorkspaces();
      set({
        workspaces,
        activeWorkspaceId: workspaceId,
        activePanel: "messages",
        conversations: [],
        activeChannelId: null,
        messages: [],
        activeThreadTs: null,
        messageError: null,
      });
      await get().validateActiveSession();
      await get().loadConversations(workspaceId, false);
      void get().refreshMetrics();
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
    }
  },

  validateActiveSession: async () => {
    const wsId = get().activeWorkspaceId;
    if (!wsId) return;
    try {
      const status = await tauriApi.validateSession(wsId);
      set({ sessionStatus: status });
    } catch (err) {
      set({
        sessionStatus: {
          health: "error",
          workspace: null,
          cookieExpiresAt: null,
          errorCode: normalizeCommandError(err).code,
          message: normalizeCommandError(err).message,
        },
      });
    }
  },

  disconnectWorkspace: async (workspaceId) => {
    try {
      await tauriApi.disconnectWorkspace(workspaceId);
      const workspaces = await tauriApi.listWorkspaces();
      const next = workspaces.find((w) => w.isActive) ?? workspaces[0] ?? null;
      set({
        workspaces,
        activeWorkspaceId: next?.id ?? null,
        conversations: [],
        activeChannelId: null,
        messages: [],
        activeThreadTs: null,
        sessionStatus: null,
        activePanel: next ? "messages" : "import",
      });
      if (next) {
        await get().selectWorkspace(next.id);
      } else {
        await get().refreshBrowsers();
      }
      void get().refreshMetrics();
    } catch (err) {
      set({ messageError: normalizeCommandError(err) });
    }
  },

  loadConversations: async (workspaceId, forceRefresh = false) => {
    set({ loadingConversations: true, messageError: null });
    try {
      const conversations = await tauriApi.listConversations(workspaceId, forceRefresh);
      const currentChannel = get().activeChannelId;
      const stillPresent = conversations.some((c) => c.id === currentChannel);
      const nextChannelId = stillPresent ? currentChannel : (conversations[0]?.id ?? null);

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
      set({
        loadingConversations: false,
        messageError: normalized,
      });
      if (normalized.code === "session_expired") {
        void get().validateActiveSession();
      }
    }
  },

  selectChannel: async (channelId, forceRefresh = false) => {
    const workspaceId = get().activeWorkspaceId;
    if (!workspaceId) return;

    set({
      activeChannelId: channelId,
      loadingMessages: true,
      messageError: null,
      activeThreadTs: null,
      threadMessages: [],
    });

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

  deleteMessage: async (ts) => {
    const { activeWorkspaceId, activeChannelId } = get();
    if (!activeWorkspaceId || !activeChannelId) return;
    try {
      await tauriApi.deleteMessage(activeWorkspaceId, activeChannelId, ts);
      set((state) => ({
        messages: state.messages.filter((m) => m.ts !== ts),
      }));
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

  refreshMetrics: async () => {
    try {
      const metrics = await tauriApi.getRuntimeMetrics();
      set({ metrics });
    } catch {
      // Ignore metrics poll failures when running outside Tauri webview.
    }
  },
}));
