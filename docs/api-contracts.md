# Local API Contracts (Tauri IPC)

React communicates exclusively with Rust via Tauri commands (`@tauri-apps/api/core` `invoke`), wrapped in `apps/desktop/src/services/tauri.ts`.
**Invariant:** Session tokens (`xoxc-*`), `d` cookies, and raw `Cookie` headers are **never** accepted from or returned to the frontend.

All TypeScript interfaces live in `packages/shared-types/src/index.ts` and mirror Rust serde structs (`camelCase`).

## 1. Session & external URL commands

| Command | Arguments | Returns | Notes |
| --- | --- | --- | --- |
| `detect_browsers` | none | `DetectedBrowser[]` | Scans Chromium-family browsers installed on the host |
| `list_browser_profiles` | `{ browserId: string }` | `BrowserProfile[]` | Lists profiles + Slack cookie presence count (read-only snapshot) |
| `import_session` | `{ browserId: string, profileDir: string, consentGranted: boolean }` | `ImportSessionResult` | Requires `consentGranted === true`; decrypts `d` cookie, bootstraps & validates `xoxc-` tokens |
| `start_webview_login` | `{ workspaceUrl?: string }` | `void` | Opens ephemeral Tauri Webview to `https://app.slack.com/client` as fallback; emits `session:imported` event on completion |
| `open_slack_in_browser` | `{ workspaceUrl?: string }` | `void` | Opens a validated `https://*.slack.com` URL in the OS default browser |
| `open_external_url` | `{ url: string }` | `void` | Opens a validated `http://`, `https://`, or `mailto:` URL in the OS default browser |
| `validate_session` | `{ workspaceId?: string }` | `SessionStatus` | Verifies active or specified workspace via `auth.test` |
| `refresh_session` | `{ workspaceId?: string }` | `SessionStatus` | Attempts local browser re-import recovery and re-validates the session |
| `disconnect_workspace` | `{ workspaceId: string }` | `void` | Deletes credentials from OS Keychain and purges local cache for that workspace |

## 2. Slack data, files & notifications commands

| Command | Arguments | Returns | Notes |
| --- | --- | --- | --- |
| `list_workspaces` | none | `Workspace[]` | Returns connected workspaces from local store |
| `set_active_workspace` | `{ workspaceId: string }` | `Workspace` | Sets the active workspace |
| `list_conversations` | `{ workspaceId: string, forceRefresh?: boolean }` | `Conversation[]` | Public/private channels, DMs, MPIMs with unread/mention counts & sidebar sections |
| `get_messages` | `{ workspaceId: string, channelId: string, cursor?: string, limit?: number, forceRefresh?: boolean }` | `MessagePage` | Syncs live Slack root messages, prunes stale live-window rows, and bridges >90-day local archive |
| `get_messages_around` | `{ workspaceId: string, channelId: string, targetTs: string, limit?: number }` | `MessagePage` | Loads a centered window around `targetTs` for search jump-to-message |
| `send_message` | `{ workspaceId: string, channelId: string, text: string, threadTs?: string }` | `Message` | Calls `chat.postMessage` and caches locally |
| `edit_message` | `{ workspaceId: string, channelId: string, ts: string, text: string }` | `Message` | Calls `chat.update` and updates local cache |
| `delete_message` | `{ workspaceId: string, channelId: string, ts: string }` | `void` | Calls `chat.delete` and marks deleted in SQLite |
| `add_reaction` | `{ workspaceId: string, channelId: string, ts: string, name: string }` | `void` | Toggles reaction (`reactions.add` / `reactions.remove` on `already_reacted`) |
| `get_thread` | `{ workspaceId: string, channelId: string, threadTs: string, cursor?: string }` | `MessagePage` | Calls `conversations.replies` and caches thread replies |
| `search_messages` | `{ workspaceId: string, query: string }` | `Message[]` | Searches live Slack `search.messages` (without polluting channel timeline cache) |
| `search_local_messages` | `{ workspaceId: string, query: string, limit?: number }` | `Message[]` | Accent-insensitive local SQLite FTS5 search (including >90-day archive) |
| `download_file` | `{ workspaceId: string, fileUrl: string, fileName: string }` | `DownloadedFile` | Host-validated `*.slack.com` download into `~/Downloads/SlackLite/` (preserves Unicode filenames) |
| `reveal_in_file_manager` | `{ path: string }` | `void` | Reveals a downloaded file in Finder/Explorer/file manager (strictly scoped to `~/Downloads/SlackLite`) |
| `fetch_file_preview` | `{ workspaceId: string, fileUrl: string }` | `FilePreviewData` | Host-validated `*.slack.com` authenticated fetch (25 MB cap, base64 payload) for in-app previews |
| `upload_file_bytes` | `{ workspaceId: string, channelId: string, fileName: string, bytes: number[], comment?: string, threadTs?: string }` | `UploadedFileResult` | Uploads files or text snippets to Slack |
| `schedule_message` | `{ workspaceId: string, channelId: string, text: string, postAt: number, threadTs?: string }` | `ScheduledMessageResult` | Schedules a message via `chat.scheduleMessage` |
| `list_pins` / `add_pin` / `remove_pin` | `{ workspaceId, channelId, ts? }` | `ChannelPin[]` / `void` | Manages pinned channel messages |
| `set_channel_topic` / `set_channel_purpose` | `{ workspaceId, channelId, topic \| purpose }` | `string` | Updates channel topic (`conversations.setTopic`) or description (`conversations.setPurpose`) and syncs SQLite |
| `list_bookmarks` | `{ workspaceId, channelId }` | `ChannelBookmark[]` | Lists channel bookmarks |
| `list_custom_emojis` | `{ workspaceId }` | `Record<string, string>` | Resolves workspace custom emoji shortcodes & chained aliases to HTTPS URLs |
| `get_user_dnd` | `{ workspaceId, userId }` | `UserDndInfo` | Fetches recipient Do Not Disturb / snooze status |
| `list_channel_files` / `list_workspace_files` | `{ workspaceId, channelId?, limit? }` | `WorkspaceFileItem[]` | Lists cached channel or workspace files |
| `send_desktop_notification` | `{ title: string, body: string, subtitle?: string, sound?: boolean }` | `void` | Dispatches a native OS desktop notification (macOS / Windows / Linux) |

## 3. Sidebar & diagnostics commands

| Command | Arguments | Returns | Notes |
| --- | --- | --- | --- |
| `set_channel_starred` / `mark_channel_read` / `leave_channel` / `browse_channels` / `join_channel` / `list_workspace_users` / `open_dm` | workspace/channel/user IDs | various | Channel membership, DM creation, and directory lookups |
| `list_drafts` / `save_draft` / `list_threads_overview` | `{ workspaceId, ... }` | `DraftItem[]` / `Message[]` | Persisted local drafts and active threads overview |
| `get_runtime_metrics` / `get_detailed_metrics` / `optimize_local_db` | none | `RuntimeMetrics` / `DetailedMetrics` / `StorageMetrics` | Live process RSS, CPU, network, and SQLite storage diagnostics |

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
    | "dbsc_cookie_invalid"
    | "session_expired"
    | "workspace_not_found"
    | "slack_api_error"
    | "rate_limited"
    | "network_error"
    | "database_error"
    | "keychain_error"
    | "internal_error";
  message: string;
  hint?: string | null;
  fallbackAvailable?: boolean;
}
```
