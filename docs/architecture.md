# SlackLite Architecture

## 1. Design goals

SlackLite is a **local-first desktop client** for Slack with **zero cloud backend**.

- All credentials live in the local OS Keychain (`keyring`).
- All cached Slack metadata and messages live in a local SQLite database (with FTS5 full-text search and >90-day archive preservation).
- React communicates exclusively with the Rust core via typed Tauri IPC commands (`@tauri-apps/api/core`).
- Target memory footprint: **< 200 MB RSS** during normal channel browsing (measured via built-in `get_runtime_metrics` and `get_detailed_metrics`).

## 2. High-level data flow

```mermaid
flowchart LR
    Browser["Chromium Browser\n(Chrome / Edge / Brave / Chromium)"] -->|"Explicit user consent\nSQLite snapshot + OS decrypt"| SessionMgr["Rust Session Manager\n(session/)"]
    Webview["Ephemeral Tauri Webview\n(fallback sign-in)"] -->|"localConfig_v2 + d cookie"| SessionMgr
    SessionMgr -->|"Save xoxc- & d cookie"| Keychain["OS Keychain"]
    Keychain -->|"Load credentials (Rust only)"| Provider["SlackProvider\n(BrowserSessionProvider)"]
    Provider <-->|"HTTPS POST slack.com/api/*"| Slack["Slack Web API"]
    Provider <-->|"Read / write cache"| SQLite["Local SQLite\n(sqlx + FTS5)"]
    Commands["Tauri Commands\n(commands/)"] <--> Provider
    Commands <--> SessionMgr
    Commands <--> SQLite
    Commands --> Notifications["OS Notifications\n(notifications/)"]
    React["React + Zustand UI\n(No tokens exposed)"] <-->|"invoke()"| Commands
```

## 3. Module boundaries

### Frontend (`apps/desktop/src/`)
- `app/`: Root application shell, lifecycle hooks, global shortcuts, and 15s background notification/unread poller (`useNotificationPoller`).
- `features/session-import/`: Browser detection, profile selection, consent dialog, import progress, and Tauri Webview sign-in fallback.
- `features/workspace/`: Workspace switcher, status indicator, disconnect/re-import controls.
- `features/channels/`: Resizable channels & DM sidebar with search filter, favorites/sections, and unread indicators.
- `features/messages/`: Virtualized message timeline with auto-load-on-scroll-up, WYSIWYG rich-text composer (`@`/`#`/`:`/`/` autocomplete, formatting shortcuts, paste-to-link, text snippets, scheduling), portal-anchored 1,870+ emoji picker with skin tones & custom emojis, Block Kit table/code-block rendering, and channel sub-tabs (Pins, Bookmarks, Files).
- `features/files/`: Inline authenticated image/thumbnail previews with bounded LRU `blob:` cache, plus full-size/fullscreen preview modal supporting Images, PDF, Word (`.docx` via `mammoth`), Excel (`.xlsx` via `exceljs` preserving theme colors, fills, borders, merges, and widths), PowerPoint (`.pptx` via `jszip`), Markdown (GFM tables via `react-markdown` + `remark-gfm`), sandboxed HTML, Audio, Video, and TXT/JSON/Code.
- `features/threads/`: Resizable right thread panel with full WYSIWYG composer, reactions, and file attachments.
- `features/search/`, `features/sidebar-views/`, `features/settings/`, `features/monitor/`: Unified local + live search, sidebar views (Unreads, Threads, Drafts, Saved, Files, Directories), theme/density/notification settings, and live resource monitor.
- `stores/`: Thin Zustand composer (`useAppStore.ts`) combining focused domain slices in `src/stores/slices/`.
- `services/`: Typed `tauriApi` wrapper around `invoke()` using `@slacklite/shared-types`.

### Backend (`apps/desktop/src-tauri/src/`)
- `session/`: Browser discovery, profile inspection, platform cookie decryption, HTTP bootstrap, Webview fallback, validation, Keychain persistence, and expiration tracking.
- `slack/`: Low-level `reqwest` HTTP client (form-encoded `token`, `Cookie` header, `Retry-After` backoff, auth-error classification, Block Kit `blocks.rs` parser, host-checked file downloads & preview fetches).
- `providers/`: `SlackProvider` async trait decoupling the rest of the app from the underlying authentication mechanism (`BrowserSessionProvider` now; future `OfficialOAuthProvider` possible without changing UI or DB layers).
- `database/`: SQLite schema, migrations, root-message timeline queries (filtering out thread replies), stale live-window pruning, and accent-insensitive FTS5 search via `sqlx`.
- `sync/`: Incremental cursor tracking and cache hydration.
- `notifications/`: Native OS desktop notifications (macOS `osascript`, Windows Toast, Linux `notify-send`).
- `commands/`: Thin Tauri command handlers mapping domain types to serializable DTOs.

## 4. Integration modes & realtime boundary

| Mode | Authentication | Compatibility |
| --- | --- | --- |
| Official Slack API | Official OAuth 2.0 | Supported scopes & Events API (requires Slack App) |
| Browser-session integration | Local `d` cookie + `xoxc-` token | Personal/internal use; requires separate policy validation before public distribution |

**Realtime sync:** SlackLite uses a lightweight 15-second background poller (`useNotificationPoller`) over `list_conversations` to update unread/mention counts, refresh active channels live, and dispatch native OS desktop notifications without requiring an app-level Socket Mode token (`xapp-`).
