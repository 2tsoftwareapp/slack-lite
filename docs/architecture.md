# SlackLite Architecture

## 1. Design goals

SlackLite is a **local-first desktop client** for Slack with **zero cloud backend**.

- All credentials live exclusively in the local OS Keychain (`keyring` crate) in release builds.
- All cached Slack metadata, messages, drafts, and offline outbox items live in a local SQLite database (`sqlx`, WAL mode) with accent-insensitive FTS5 full-text search and >90-day archive preservation.
- React 19 communicates exclusively with the Rust core via typed, domain-scoped Tauri IPC modules (`@tauri-apps/api/core` wrapped by `tauriApi`).
- Measured physical memory footprint: **~35 MB RAM** (`ri_phys_footprint` on macOS ARM64, matching Activity Monitor), exposed live in the built-in Resource Monitor (`⌘⇧M`).

## 2. High-level data flow

```mermaid
flowchart LR
    Browser["Local Browser\n(Chrome / Edge / Brave / Chromium / Firefox)"] -->|"Explicit user consent\nRead-only snapshot + OS decrypt"| SessionMgr["Rust Session Manager\n(session/)"]
    Webview["Ephemeral Tauri Webview\n(fallback sign-in)"] -->|"localConfig_v2 + d cookie"| SessionMgr
    SessionMgr -->|"Save xoxc- & d cookie"| Keychain["OS Keychain"]
    Keychain -->|"Load credentials (Rust only)"| Provider["SlackProvider\n(BrowserSessionProvider)"]
    Provider <-->|"HTTPS POST slack.com/api/*"| Slack["Slack Web API"]
    Provider <-->|"WSS RTM stream (tokio-tungstenite)"| Realtime["Realtime Engine\n(realtime/)"]
    Provider <-->|"Read / write cache & outbox"| SQLite["Local SQLite\n(sqlx + FTS5)"]
    Commands["Tauri Commands\n(commands/)"] <--> Provider
    Commands <--> SessionMgr
    Commands <--> SQLite
    Commands --> OS["OS Tray, Badges, Notifications,\nDeep Links & Auto-Updater"]
    React["React 19 + Zustand + TanStack Query\n(No tokens exposed)"] <-->|"invoke() & events"| Commands
```

## 3. Module boundaries

### Frontend (`apps/desktop/src/`)
- **State architecture (Hybrid):**
  - **Zustand (`immer`)** (`stores/useAppStore.ts` composing `stores/slices/*Slice.ts`) manages live chat timeline, optimistic mutations, RTM WebSocket events, sidebar navigation, shell width budget, and theme/display preferences.
  - **`@tanstack/react-query`** (`lib/queryClient.ts`) manages panel/tab CRUD data (pins, bookmarks, channel files, members, scheduled/sent messages, Slack Connect invites, canvases, lists).
  - **`@tanstack/react-form` + `zod`** validates all user-input forms.
  - **React 19 `<Activity>`** preserves DOM & draft/scroll state across toggleable panels and tabs (Messages, Canvas, Lists, Settings views, sidebar, split view).
- `app/`: Root shell (`App.tsx`), responsive shell width budget (`useShellWidthBudget.ts`), global keyboard shortcuts (`useGlobalShortcuts.ts`), RTM event handler, outbox flusher, and 15s fallback poller.
- `features/session-import/`: Browser detection (Chromium family + Firefox), profile picker, explicit consent dialog, and ephemeral Webview sign-in fallback.
- `features/workspace/` & `features/channels/`: Scrollable workspace rail, resizable channel/DM sidebar, drag-and-drop custom sections, Slack Connect badges, and split-view controls.
- `features/messages/` & `features/threads/`: Virtualized timeline, WYSIWYG composer (`@`/`#`/`:`/`/` autocomplete, formatting, snippets, polls, scheduling, multi-file drag-and-drop), offline thread & channel outbox bar, 1,870+ emoji picker with skin tones & custom emojis, GIF picker, interactive Block Kit actions, and channel sub-tabs (Pins, Bookmarks, Files, Canvas, Lists).
- `features/canvas/`, `features/lists/`, `features/huddles/`, `features/workflows/`, `features/apps/`, `features/ai-catchup/`: TipTap v3 Canvas editor, Table/Kanban Slack Lists, Huddle dock, Workflow Builder triggers, App Home/Modals, and optional Local/BYOK AI Catch-up.
- `features/files/`: Bounded LRU `blob:` image cache and fullscreen preview modal supporting Images (lightbox), PDF.js (with in-doc search), Excel (`exceljs` with theme-tokenized chrome), Word (`mammoth`), PowerPoint (`jszip`), GFM Markdown, sandboxed HTML, Audio/Video clips, and syntax-highlighted code.
- `features/settings/`: Multi-view categorized Preferences (`Appearance & Display`, `Notifications & Tray`, `Messages & Emoji`, `AI & Catch-Up`, `Workspaces & Sessions`, `System & Diagnostics`) with searchable `tablist` nav, Auto OS Light/Dark sync, custom Slack sidebar hex theme import, UI zoom (`⌘+`/`⌘-`/`⌘0`), 12h/24h clock format, i18n (`en`/`vi`/`ja`), accessibility, and storage/cache controls.
- `services/tauri/`: Domain-scoped IPC modules (`sessionApi`, `slackApi`, `channelExtrasApi`, `collaborationApi`, `desktopApi`, `messageDeliveryApi`, `metricsApi`, `productivityApi`, `realtimeApi`, `workspaceAppsApi`, `sectionsApi`, `customEmojiApi`, `fileActionsApi`, `userProfileApi`) composed into `tauriApi`.
- `theme/`: WCAG-verified light/dark presets (`contrast.test.ts`), display preferences (`displayPrefs.ts`), and semantic CSS custom properties (`var(--sl-*)`).

### Backend (`apps/desktop/src-tauri/src/`)
- `session/`: Browser discovery (Chromium + Firefox), read-only profile snapshots, OS cookie decryption, HTTP bootstrap, Webview fallback, Keychain persistence (`ZeroizeOnDrop`), and recovery.
- `realtime/`: Persistent `tokio-tungstenite` WebSocket RTM client with exponential backoff, heartbeat, and typed Tauri event emission.
- `slack/`: Low-level `reqwest` HTTP client, `Retry-After` backoff, Block Kit & Canvas HTML parsers, host-checked file downloads & preview fetches.
- `providers/`: `SlackProvider` async trait isolating browser-session auth (`BrowserSessionProvider`) from the rest of the app.
- `database/`: SQLite schema, migrations, root-message timeline queries, accent-insensitive FTS5 search (`search.rs`), drafts, offline outbox queue, and storage breakdown/VACUUM.
- `metrics/`: Cross-platform telemetry with macOS `ri_phys_footprint` sampler (`platform.rs`).
- `models.rs` & `models_extras/`: Domain-split serde DTOs synchronized with `packages/shared-types/src/`.
- `tray.rs`, `badge.rs`, `autostart.rs`, `deep_link.rs`, `updater.rs`, `notifications/`: Native OS desktop integrations.
- `commands/`: Thin Tauri command handlers organized by domain.

## 4. Realtime & offline boundary

SlackLite maintains a persistent WebSocket RTM connection (`realtime/rtm.rs`) for sub-second messages, edits, deletes, reactions, typing indicators, presence, and multi-device read-cursor sync. When the WebSocket is disconnected, a lightweight 15-second poller (`useNotificationPoller`) acts as an automatic fallback, while messages composed offline are durably persisted in SQLite (`outbox`) and flushed FIFO on reconnect.
