export type BrowserId = "chrome" | "chromium" | "edge" | "brave" | "firefox";

export interface DetectedBrowser {
  id: BrowserId;
  name: string;
  family: "chromium" | "firefox";
  dataDir: string;
  profileCount: number;
}

export interface BrowserProfile {
  browserId: BrowserId;
  dir: string;
  displayName: string;
  profilePath: string;
  isLastUsed: boolean;
  hasCookiesDb: boolean;
  slackCookieCount: number | null;
}

export interface Workspace {
  id: string;
  name: string;
  domain: string | null;
  url: string | null;
  iconUrl: string | null;
  userId: string | null;
  userName: string | null;
  isActive: boolean;
  sourceBrowser: string | null;
  sourceProfile: string | null;
  cookieExpiresAt: number | null;
}

export interface ImportSessionResult {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  importMethod: "native_decrypt" | "webview_login";
}

export type SessionHealth = "valid" | "expired" | "missing" | "error";

export interface SessionStatus {
  health: SessionHealth;
  workspace: Workspace | null;
  cookieExpiresAt: number | null;
  errorCode: string | null;
  message: string | null;
}

export type ConversationType =
  | "public_channel"
  | "private_channel"
  | "im"
  | "mpim";

export interface Conversation {
  id: string;
  workspaceId: string;
  name: string;
  conversationType: ConversationType;
  topic: string | null;
  purpose: string | null;
  isArchived: boolean;
  isMember: boolean;
  numMembers: number | null;
  dmUserId: string | null;
  avatarUrl: string | null;
  isBot: boolean;
  lastMessageTs: string | null;
  sortOrder: number | null;
  hasUnreads: boolean;
  mentionCount: number;
  sectionName: string | null;
  isExtShared?: boolean;
}

export interface Reaction {
  name: string;
  count: number;
  users: string[];
}

export interface MessageFile {
  id: string;
  name: string;
  title: string | null;
  mimetype: string | null;
  filetype: string | null;
  size: number | null;
  urlPrivate: string | null;
  thumbUrl: string | null;
  textPreview?: string | null;
}

export interface MessageAttachment {
  title: string | null;
  titleLink: string | null;
  text: string | null;
  fallback: string | null;
  serviceName: string | null;
  authorName: string | null;
  imageUrl: string | null;
}

export interface Message {
  workspaceId: string;
  channelId: string;
  ts: string;
  userId: string | null;
  userName: string | null;
  avatarUrl: string | null;
  text: string;
  threadTs: string | null;
  replyCount: number;
  editedTs: string | null;
  deleted: boolean;
  reactions: Reaction[];
  files: MessageFile[];
  attachments: MessageAttachment[];
  createdAt: number;
  /** Client-only optimistic delivery state; never persisted or returned by Rust IPC. */
  optimisticStatus?: "sending" | "failed";
}

export interface MessagePage {
  messages: Message[];
  nextCursor: string | null;
  hasMore: boolean;
  hasNewer?: boolean;
  fromCache: boolean;
}

export interface DownloadedFile {
  path: string;
  bytes: number;
  url: string;
}

export interface FilePreviewData {
  bytesBase64: string;
  contentType: string | null;
  size: number;
}

export interface DraftItem {
  workspaceId: string;
  channelId: string;
  text: string;
  updatedAt: number;
}

export interface WorkspaceFileItem {
  channelId: string;
  messageTs: string;
  userName: string | null;
  createdAt: number;
  file: MessageFile;
}

export interface WorkspaceUser {
  workspaceId: string;
  id: string;
  username: string | null;
  displayName: string | null;
  realName: string | null;
  avatarUrl: string | null;
  isBot: boolean;
}

export interface RuntimeMetrics {
  rssMb: number;
  coreRssMb: number;
  virtualMb: number;
  cpuPercent: number;
  targetMb: number;
  workspaceCount: number;
  conversationCount: number;
  cachedMessageCount: number;
  providerMode: "browser_session" | "official_oauth";
}

export type ProcessRole =
  | "core"
  | "webview_renderer"
  | "webview_network"
  | "webview_gpu"
  | "helper";

export interface ProcessMetrics {
  pid: number;
  parentPid: number | null;
  name: string;
  role: ProcessRole;
  rssMb: number;
  virtualMb: number;
  cpuPercent: number;
  threadCount: number | null;
}

export interface StorageMetrics {
  dbBytes: number;
  walBytes: number;
  shmBytes: number;
  downloadsBytes: number;
  ftsEnabled: boolean;
  workspaceCount: number;
  conversationCount: number;
  cachedMessageCount: number;
}

export interface NetworkMetrics {
  totalRequests: number;
  failedRequests: number;
  rateLimitedCount: number;
  bytesReceived: number;
  bytesSent: number;
  inFlightRequests: number;
  lastLatencyMs: number | null;
  lastSyncAtMs: number | null;
}

export interface MetricsSample {
  timestampMs: number;
  totalRssMb: number;
  coreRssMb: number;
  cpuPercent: number;
}

export interface DetailedMetrics {
  summary: RuntimeMetrics;
  peakRssMb: number;
  systemTotalRamMb: number;
  systemUsedRamMb: number;
  cpuCoreCount: number;
  uptimeSecs: number;
  totalThreads: number | null;
  processes: ProcessMetrics[];
  storage: StorageMetrics;
  network: NetworkMetrics;
  history: MetricsSample[];
}

export interface ChannelPin {
  channelId: string;
  message: Message;
  pinnedBy: string | null;
  created: number | null;
}

export interface ChannelBookmark {
  id: string;
  channelId: string;
  title: string;
  link: string;
  emoji: string | null;
  iconUrl: string | null;
  bookmarkType: string;
}

export interface SidebarSectionInfo {
  id: string;
  name: string;
  sectionType: string;
  channelIds: string[];
}

export interface SlackConnectInvite {
  id: string;
  channelId: string | null;
  channelName: string;
  direction: "incoming" | "outgoing";
  status: string;
  invitingTeamName: string | null;
  invitingUserName: string | null;
  recipientEmail: string | null;
  dateCreated: number | null;
}

export interface UserGroup {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  userCount: number;
  userIds: string[];
}

export interface UserDndInfo {
  dndEnabled: boolean;
  snoozeEnabled: boolean;
  snoozeEndtime: number | null;
  nextDndStartTs: number | null;
  nextDndEndTs: number | null;
}

export interface ScheduledMessageResult {
  scheduledMessageId: string;
  channelId: string;
  postAt: number;
}

export interface ScheduledMessageItem {
  id: string;
  channelId: string;
  postAt: number;
  dateCreated: number;
  text: string;
}

export interface UploadedFileResult {
  fileId: string;
  title: string;
}

export interface OutboxItem {
  id: number;
  workspaceId: string;
  channelId: string;
  threadTs: string | null;
  text: string;
  queuedAt: number;
  lastError: string | null;
}

export interface RealtimeStatus {
  connected: boolean;
  workspaceId: string | null;
}

export type RealtimeEvent =
  | { kind: "connected"; workspaceId: string }
  | { kind: "disconnected"; workspaceId: string; reason: string | null }
  | {
      kind: "message";
      workspaceId: string;
      channelId: string;
      ts: string;
      threadTs: string | null;
      userId: string | null;
      text: string;
    }
  | {
      kind: "message_changed";
      workspaceId: string;
      channelId: string;
      ts: string;
      text: string;
      editedTs: string | null;
    }
  | { kind: "message_deleted"; workspaceId: string; channelId: string; ts: string }
  | {
      kind: "reaction_added";
      workspaceId: string;
      channelId: string;
      ts: string;
      reaction: string;
      userId: string;
    }
  | {
      kind: "reaction_removed";
      workspaceId: string;
      channelId: string;
      ts: string;
      reaction: string;
      userId: string;
    }
  | { kind: "user_typing"; workspaceId: string; channelId: string; userId: string }
  | { kind: "channel_marked"; workspaceId: string; channelId: string; ts: string }
  | { kind: "presence_change"; workspaceId: string; userId: string; presence: string };

export type CommandErrorCode =
  | "consent_required"
  | "browser_not_found"
  | "profile_not_found"
  | "no_slack_session"
  | "cookie_decryption_failed"
  | "app_bound_encryption"
  | "dbsc_cookie_invalid"
  | "session_expired"
  | "workspace_not_found"
  | "slack_api_error"
  | "rate_limited"
  | "network_error"
  | "database_error"
  | "keychain_error"
  | "internal_error";

export interface CommandError {
  code: CommandErrorCode;
  message: string;
  hint?: string | null;
  fallbackAvailable?: boolean;
}
