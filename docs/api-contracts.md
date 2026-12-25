# Local API Contracts (Tauri IPC)

React communicates exclusively with Rust via Tauri commands (`@tauri-apps/api/core` `invoke`).
**Invariant:** Session tokens (`xoxc-*`), `d` cookies, and raw `Cookie` headers are **never** accepted from or returned to the frontend.

All TypeScript interfaces live in `packages/shared-types/src/index.ts` and mirror Rust serde structs (`camelCase`).

## 1. Session management commands

| Command | Arguments | Returns | Notes |
| --- | --- | --- | --- |
| `detect_browsers` | none | `DetectedBrowser[]` | Scans Chromium-family browsers installed on the host |
| `list_browser_profiles` | `{ browserId: string }` | `BrowserProfile[]` | Lists profiles + Slack cookie presence count (read-only snapshot) |
| `import_session` | `{ browserId: string, profileDir: string, consentGranted: boolean }` | `ImportSessionResult` | Requires `consentGranted === true`; decrypts `d` cookie, bootstraps & validates `xoxc-` tokens |
| `start_webview_login` | none | `void` | Opens ephemeral Tauri Webview to `https://app.slack.com/client` as fallback; emits `session:imported` event on completion |
| `validate_session` | `{ workspaceId?: string }` | `SessionStatus` | Verifies active or specified workspace via `auth.test` |
| `disconnect_workspace` | `{ workspaceId: string }` | `void` | Deletes credentials from OS Keychain and purges local cache for that workspace |

## 2. Slack data commands

| Command | Arguments | Returns | Notes |
| --- | --- | --- | --- |
| `list_workspaces` | none | `Workspace[]` | Returns connected workspaces from local store |
| `set_active_workspace` | `{ workspaceId: string }` | `Workspace` | Sets the active workspace |
| `list_conversations` | `{ workspaceId: string, forceRefresh?: boolean }` | `Conversation[]` | Public channels, private channels, DMs, MPIMs; SQLite-backed with remote refresh |
| `get_messages` | `{ workspaceId: string, channelId: string, cursor?: string, limit?: number, forceRefresh?: boolean }` | `MessagePage` | Hydrates from SQLite cache and refreshes from Slack API |
| `send_message` | `{ workspaceId: string, channelId: string, text: string, threadTs?: string }` | `Message` | Calls `chat.postMessage` and caches locally |
| `edit_message` | `{ workspaceId: string, channelId: string, ts: string, text: string }` | `Message` | Calls `chat.update` and updates local cache |
| `delete_message` | `{ workspaceId: string, channelId: string, ts: string }` | `void` | Calls `chat.delete` and marks deleted in SQLite |
| `add_reaction` | `{ workspaceId: string, channelId: string, ts: string, name: string }` | `void` | Calls `reactions.add` |
| `get_thread` | `{ workspaceId: string, channelId: string, threadTs: string, cursor?: string }` | `MessagePage` | Calls `conversations.replies` |
| `search_messages` | `{ workspaceId: string, query: string }` | `Message[]` | Searches local SQLite cache + Slack `search.messages` |
| `download_file` | `{ workspaceId: string, fileUrl: string, fileName: string }` | `DownloadedFile` | Host-validated `*.slack.com` download into local downloads dir |

## 3. Diagnostics commands

| Command | Arguments | Returns | Notes |
| --- | --- | --- | --- |
| `get_runtime_metrics` | none | `RuntimeMetrics` | Returns live process RSS (MB), cached counts, and active provider mode for verifying the < 200 MB target |

## 4. Error format

All commands return structured errors serialized as:

```ts
export interface CommandError {
  code:
    | "consent_required"
    | "browser_not_found"
    | "profile_not_found"
    | "no_slack_session"
    | "cookie_decryption_failed"
    | "app_bound_encryption"
    | "session_expired"
    | "workspace_not_found"
    | "slack_api_error"
    | "rate_limited"
    | "network_error"
    | "database_error"
    | "keychain_error"
    | "internal_error";
  message: string;
  hint?: string;
  fallbackAvailable?: boolean;
}
```
