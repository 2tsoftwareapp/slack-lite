import type { StateCreator } from "zustand";
import type {} from "zustand/middleware/immer";
import type { AsyncState } from "@/lib/asyncState";
import type { QuickReactionSlotIndex, QuickReactionTuple } from "@/lib/quickReactionsPrefs";
import type { SearchScope } from "@/lib/searchHits";
import type { ClockFormat, ThemeId, ThemeSyncMode } from "@/theme";
import type {
  BrowserId,
  BrowserProfile,
  CommandError,
  Conversation,
  DetailedMetrics,
  DetectedBrowser,
  ImportSessionResult,
  Message,
  RuntimeMetrics,
  SessionStatus,
  Workspace,
} from "@/types";

export type ActivePanel = "messages" | "import" | "settings" | "monitor";
export type RailView = "home" | "dms" | "activity" | "files";
export type HomeSubView = "channel" | "unreads" | "threads" | "drafts" | "saved" | "directories";

export interface SessionImportSlice {
  browsers: DetectedBrowser[];
  selectedBrowserId: BrowserId | null;
  profiles: BrowserProfile[];
  selectedProfileDir: string | null;
  browsersReq: AsyncState;
  profilesReq: AsyncState;
  importReq: AsyncState;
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
  validateSessionReq: AsyncState;
  refreshSessionReq: AsyncState;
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
  conversationsReq: AsyncState;
  loadingConversations: boolean;
  activeChannelId: string | null;
  lastChannelByWorkspace: Record<string, string>;
  messages: Message[];
  messagesCursor: string | null;
  messagesHasMore: boolean;
  messagesHasNewer: boolean;
  messagesFromCache: boolean;
  messagesReq: AsyncState;
  loadMoreReq: AsyncState;
  sendReq: AsyncState;
  loadingMessages: boolean;
  sendingMessage: boolean;
  messageError: CommandError | null;

  loadConversations: (workspaceId: string, forceRefresh?: boolean) => Promise<void>;
  selectChannel: (channelId: string, forceRefresh?: boolean) => Promise<void>;
  loadMoreMessages: () => Promise<void>;
  sendMessage: (text: string, threadTs?: string, replyBroadcast?: boolean) => Promise<boolean>;
  editMessage: (ts: string, text: string) => Promise<boolean>;
  deleteMessage: (ts: string) => Promise<void>;
  addReaction: (ts: string, name: string) => Promise<void>;
  toggleStarConversation: (channelId: string, starred: boolean) => Promise<void>;
}

export interface ThreadSearchSlice {
  activeThreadTs: string | null;
  threadMessages: Message[];
  threadReq: AsyncState;
  loadingThread: boolean;

  openThread: (threadTs: string) => Promise<void>;
  closeThread: () => void;
}

export interface SearchSlice {
  /** Quick-find dropdown under the top bar (recent places, quick matches, top hits). */
  searchInlineOpen: boolean;
  /** Full "Results for: ..." page that replaces the message pane. */
  searchOpen: boolean;
  searchQuery: string;
  searchScope: SearchScope;
  searchLocal: Message[];
  searchLive: Message[];
  searchLocalReq: AsyncState;
  searchLiveReq: AsyncState;
  focusMessageTs: string | null;
  highlightedMessageTs: string | null;
  highlightQuery: string;
  recentPlaces: Record<string, string[]>;

  setSearchInlineOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setSearchScope: (scope: SearchScope) => void;
  /** Called on every keystroke: local archive immediately, official Slack debounced. */
  typeSearch: (text: string) => void;
  /** Runs local + official search right now (Enter / "Show results"). */
  runSearch: (query: string) => Promise<void>;
  showSearchResults: () => void;
  openSearchHit: (channelId: string, ts: string, threadTs?: string | null) => Promise<void>;
  jumpToDate: (
    channelId: string,
    target: { kind: "latest" } | { kind: "beginning" } | { kind: "timestamp"; unixSecs: number },
  ) => Promise<void>;
  openPlace: (channelId: string) => Promise<void>;
  trackRecentPlace: (channelId: string) => void;
  clearFocusMessage: () => void;
}

export type MessageDensity = "cozy" | "compact";
export type ComposerEnterBehavior = "send" | "newline";

export interface ThemeSlice {
  themeId: ThemeId;
  themeSyncMode: ThemeSyncMode;
  customSidebarTheme: string;
  uiZoom: number;
  clockFormat: ClockFormat;
  messageDensity: MessageDensity;
  composerEnterBehavior: ComposerEnterBehavior;
  quickReactions: QuickReactionTuple;
  quickReactionsEnabled: boolean;
  defaultSkinTone: number;
  customEmojisByWorkspace: Record<string, Record<string, string>>;
  setThemeId: (themeId: ThemeId) => void;
  setThemeSyncMode: (mode: ThemeSyncMode) => void;
  syncThemeWithOs: (prefersDark: boolean) => void;
  setCustomSidebarTheme: (raw: string) => void;
  resetCustomSidebarTheme: () => void;
  setUiZoom: (pct: number) => void;
  stepUiZoom: (delta: number) => void;
  resetUiZoom: () => void;
  setClockFormat: (format: ClockFormat) => void;
  setMessageDensity: (density: MessageDensity) => void;
  setComposerEnterBehavior: (behavior: ComposerEnterBehavior) => void;
  setQuickReactionSlot: (index: QuickReactionSlotIndex, shortcode: string) => void;
  setQuickReactionsEnabled: (enabled: boolean) => void;
  resetQuickReactions: () => void;
  setDefaultSkinTone: (tone: number) => void;
  loadCustomEmojis: (workspaceId: string, force?: boolean) => Promise<void>;
}

export interface SidebarSlice {
  railView: RailView;
  homeSubView: HomeSubView;
  unreadsOnly: boolean;
  mutedByWorkspace: Record<string, string[]>;
  savedByWorkspace: Record<string, Message[]>;
  navHistory: string[];
  navIndex: number;
  drafts: Record<string, string>;
  starringChannelIds: string[];
  browseChannelsOpen: boolean;
  newDmOpen: boolean;
  sidebarCollapsed: boolean;
  editMessageRequestTs: string | null;

  setRailView: (view: RailView) => void;
  setHomeSubView: (view: HomeSubView) => void;
  setUnreadsOnly: (only: boolean) => void;
  setBrowseChannelsOpen: (open: boolean) => void;
  setNewDmOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  requestEditMessage: (ts: string | null) => void;
  toggleMuteChannel: (channelId: string) => void;
  toggleSaveMessage: (message: Message) => void;
  pushNavHistory: (channelId: string) => void;
  navBack: () => Promise<void>;
  navForward: () => Promise<void>;
  loadDrafts: (workspaceId: string) => Promise<void>;
  saveDraft: (channelId: string, text: string) => Promise<void>;
  markChannelRead: (channelId: string) => Promise<void>;
  markAllChannelsRead: () => Promise<void>;
  leaveChannel: (channelId: string, isDm: boolean) => Promise<void>;
  joinChannel: (channelId: string) => Promise<void>;
  openDmWithUser: (userId: string) => Promise<void>;
}

export interface MonitorSlice {
  detailedMetrics: DetailedMetrics | null;
  monitorReq: AsyncState;
  optimizeDbReq: AsyncState;
  monitorPaused: boolean;
  monitorIntervalMs: 1000 | 2000 | 5000;

  setMonitorPaused: (paused: boolean) => void;
  setMonitorIntervalMs: (intervalMs: 1000 | 2000 | 5000) => void;
  refreshDetailedMetrics: () => Promise<void>;
  optimizeLocalDb: () => Promise<void>;
}

export type AppStore = SessionImportSlice &
  WorkspaceSlice &
  MessagingSlice &
  ThreadSearchSlice &
  SearchSlice &
  SidebarSlice &
  ThemeSlice &
  MonitorSlice;

export type AppSliceCreator<T> = StateCreator<AppStore, [["zustand/immer", never]], [], T>;
export type AppStoreSet = Parameters<AppSliceCreator<unknown>>[0];
export type AppStoreGet = () => AppStore;
