export type BrowserId = "chrome" | "chromium" | "edge" | "brave";

export interface DetectedBrowser {
  id: BrowserId;
  name: string;
  family: "chromium";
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

export interface RuntimeMetrics {
  rssMb: number;
  virtualMb: number;
  targetMb: number;
  workspaceCount: number;
  conversationCount: number;
  cachedMessageCount: number;
  providerMode: "browser_session" | "official_oauth";
}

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
