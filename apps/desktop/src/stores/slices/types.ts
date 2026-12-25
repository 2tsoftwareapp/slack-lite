import type { StateCreator } from "zustand";
import type { ThemeId } from "@/theme";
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

export interface SessionImportSlice {
  browsers: DetectedBrowser[];
  selectedBrowserId: BrowserId | null;
  profiles: BrowserProfile[];
  selectedProfileDir: string | null;
  loadingBrowsers: boolean;
  loadingProfiles: boolean;
  importing: boolean;
  webviewLoginPending: boolean;
  externalLoginPending: boolean;
  importError: CommandError | null;

  refreshBrowsers: () => Promise<void>;
  selectBrowser: (browserId: BrowserId) => Promise<void>;
  selectProfile: (profileDir: string) => void;
  importSelectedProfile: (consentGranted: boolean) => Promise<void>;
  startWebviewLogin: (workspaceUrl?: string | null) => Promise<void>;
  openSlackInBrowser: (workspaceUrl?: string | null) => Promise<void>;
  clearExternalLoginPending: () => void;
  handleWebviewImported: (result: ImportSessionResult) => Promise<void>;
  handleWebviewEnded: (timedOut: boolean) => void;
}

export interface WorkspaceSlice {
  bootstrapped: boolean;
  activePanel: ActivePanel;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  sessionStatus: SessionStatus | null;
  refreshingSession: boolean;
  metrics: RuntimeMetrics | null;

  bootstrap: () => Promise<void>;
  setActivePanel: (panel: ActivePanel) => void;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  validateActiveSession: () => Promise<void>;
  refreshActiveSession: () => Promise<void>;
  disconnectWorkspace: (workspaceId: string) => Promise<void>;
  refreshMetrics: () => Promise<void>;
}

export interface MessagingSlice {
  conversations: Conversation[];
  loadingConversations: boolean;
  activeChannelId: string | null;
  lastChannelByWorkspace: Record<string, string>;
  messages: Message[];
  messagesCursor: string | null;
  messagesHasMore: boolean;
  messagesFromCache: boolean;
  loadingMessages: boolean;
  sendingMessage: boolean;
  messageError: CommandError | null;

  activeThreadTs: string | null;
  threadMessages: Message[];
  loadingThread: boolean;
  searchOpen: boolean;
  searchQuery: string;
  searchResults: Message[];
  searching: boolean;

  loadConversations: (workspaceId: string, forceRefresh?: boolean) => Promise<void>;
  selectChannel: (channelId: string, forceRefresh?: boolean) => Promise<void>;
  loadMoreMessages: () => Promise<void>;
  sendMessage: (text: string, threadTs?: string) => Promise<boolean>;
  editMessage: (ts: string, text: string) => Promise<boolean>;
  deleteMessage: (ts: string) => Promise<void>;
  addReaction: (ts: string, name: string) => Promise<void>;
  openThread: (threadTs: string) => Promise<void>;
  closeThread: () => void;
  setSearchOpen: (open: boolean) => void;
  runSearch: (query: string) => Promise<void>;
}

export interface ThemeSlice {
  themeId: ThemeId;
  setThemeId: (themeId: ThemeId) => void;
}

export type AppStore = SessionImportSlice & WorkspaceSlice & MessagingSlice & ThemeSlice;

export type AppSliceCreator<T> = StateCreator<AppStore, [], [], T>;
