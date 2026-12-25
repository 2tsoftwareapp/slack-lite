# SlackLite Architecture

## 1. Design goals

SlackLite is a **local-first desktop client** for Slack with **zero cloud backend**.

- All credentials live in the local OS Keychain (`keyring`).
- All cached Slack metadata and messages live in a local SQLite database.
- React communicates exclusively with the Rust core via typed Tauri IPC commands (`@tauri-apps/api/core`).
- Target memory footprint: **< 200 MB RSS** during normal channel browsing (measured via built-in `get_runtime_metrics`).

## 2. High-level data flow

```mermaid
flowchart LR
    Browser["Chromium Browser\n(Chrome / Edge / Brave / Chromium)"] -->|"Explicit user consent\nSQLite snapshot + OS decrypt"| SessionMgr["Rust Session Manager\n(session/)"]
    Webview["Ephemeral Tauri Webview\n(fallback sign-in)"] -->|"localConfig_v2 + d cookie"| SessionMgr
    SessionMgr -->|"Save xoxc- & d cookie"| Keychain["OS Keychain"]
    Keychain -->|"Load credentials (Rust only)"| Provider["SlackProvider\n(BrowserSessionProvider)"]
    Provider <-->|"HTTPS POST slack.com/api/*"| Slack["Slack Web API"]
    Provider <-->|"Read / write cache"| SQLite["Local SQLite\n(sqlx)"]
    Commands["Tauri Commands\n(commands/)"] <--> Provider
    Commands <--> SessionMgr
    Commands <--> SQLite
    React["React + Zustand UI\n(No tokens exposed)"] <-->|"invoke()"| Commands
```

## 3. Module boundaries

### Frontend (`apps/desktop/src/`)
- `app/`: Root application shell, layout, and error boundary.
- `features/session-import/`: Browser detection, profile selection, consent dialog, import progress, and Tauri Webview sign-in fallback.
- `features/workspace/`: Workspace switcher, status indicator, disconnect/re-import controls.
- `features/channels/`: Channels and DM sidebar with search filter and unread indicators.
- `features/messages/`: Message timeline, composer, reactions, edit/delete actions.
- `features/threads/`, `features/search/`, `features/files/`, `features/settings/`: Incremental Milestone 2+ feature slices.
- `stores/`: Zustand stores holding UI state and cached views (never credentials).
- `services/`: Typed wrapper around `invoke()` using `@slacklite/shared-types`.

### Backend (`apps/desktop/src-tauri/src/`)
- `session/`: Browser discovery, profile inspection, platform cookie decryption, HTTP bootstrap, Webview fallback, validation, Keychain persistence, and expiration tracking.
- `slack/`: Low-level `reqwest` HTTP client mirroring `2tsoftwareapp/slack-cli/src/api.js` (form-encoded `token`, `Cookie` header, `Retry-After` backoff, auth-error classification, host-checked file downloads).
- `providers/`: `SlackProvider` async trait decoupling the rest of the app from the underlying authentication mechanism (`BrowserSessionProvider` now; future `OfficialOAuthProvider` possible without changing UI or DB layers).
- `database/`: SQLite schema, migrations, and cache queries via `sqlx`.
- `sync/`: Incremental cursor tracking and cache hydration.
- `notifications/`: Native desktop notifications (Milestone 2+).
- `commands/`: Thin Tauri command handlers mapping domain types to serializable DTOs.

## 4. Integration modes & realtime boundary

| Mode | Authentication | Compatibility |
| --- | --- | --- |
| Official Slack API | Official OAuth 2.0 | Supported scopes & Events API (requires Slack App) |
| Browser-session integration | Local `d` cookie + `xoxc-` token | Personal/internal use; requires separate policy validation before public distribution |

**Realtime limitation:** Slack's official Events API requires a configured Slack App and webhook/Socket Mode app token (`xapp-`). Milestone 1 validates end-to-end session import, workspace/channel loading, message history, SQLite caching, and RAM consumption. Realtime sync (polling or permitted WebSocket mechanism behind `SlackProvider`) is isolated to Phase 8.
