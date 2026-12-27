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

export interface WorkspaceUser {
  workspaceId: string;
  id: string;
  username: string | null;
  displayName: string | null;
  realName: string | null;
  avatarUrl: string | null;
  isBot: boolean;
}

export interface UserProfileField {
  label: string;
  value: string;
}

export interface UserProfileDetails {
  id: string;
  username: string | null;
  displayName: string | null;
  realName: string | null;
  title: string | null;
  pronouns: string | null;
  statusText: string | null;
  statusEmoji: string | null;
  email: string | null;
  phone: string | null;
  tz: string | null;
  tzLabel: string | null;
  tzOffset: number | null;
  avatarUrl: string | null;
  isBot: boolean;
  isAdmin: boolean;
  customFields: UserProfileField[];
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
