# Slack Lite

Local-first desktop Slack client built with **Tauri 2**, **React 19 + TypeScript**, **Tailwind CSS v4**, **Zustand**, **Rust**, and **SQLite**.

> **Important policy notice:** Slack Lite imports a user-authorized local browser session (`d` cookie + `xoxc-` web token) for personal/internal local use, modeled after [2tsoftwareapp/slack-cli](https://github.com/2tsoftwareapp/slack-cli). Public distribution still requires Slack's written approval of the authentication and API usage model.

## Resource benchmark: Slack Lite vs Official Slack (macOS ARM64)

Measured with macOS `vmmap` / `proc_pid_rusage` (`ri_phys_footprint`, matching macOS Activity Monitor) during active multi-workspace browsing:

| Metric | Slack Lite (Tauri 2 + Rust) | Official Slack Desktop (Electron) |
| --- | --- | --- |
| **Physical RAM footprint** | **~35 MB** (peak ~35 MB in dev; ~25–35 MB release) | **~700 MB – 1.4 GB+** (multi-process Chromium) |
| **Idle CPU usage** | **~0.2% – 0.5%** | **~2% – 6%** |
| **Initial JS startup bundle** | **566 kB** (`160 kB` gzip; heavy viewers lazy-loaded) | **Multi-MB Electron + Chromium bundle** |
| **Runtime engine** | Native OS WebView + compiled Rust core | Bundled Chromium + Node.js runtime |
| **Offline >90-day archive** | Local SQLite + accent-insensitive FTS5 search | 90-day free-plan cutoff |

*Note: On macOS, Slack Lite's built-in Resource Monitor (`⌘⇧M`) reports `ri_phys_footprint` (matching Activity Monitor) rather than raw RSS, which otherwise includes ~90 MB of shared macOS system frameworks.*

---

## Feature Parity & Roadmap (Slack Lite vs Official Slack)

### 1. Authentication, Workspaces & Security — **Done**
- [x] Chromium-family browser detection (Chrome, Chromium, Edge, Brave) & profile picker with explicit user consent
- [x] Native OS cookie decryption + ephemeral Tauri Webview sign-in fallback
- [x] Multi-workspace switching & session health validation / auto-recovery
- [x] OS Keychain credential storage (`keyring`) + `ZeroizeOnDrop` & redacted `Debug` logs (zero secrets in React or SQLite)
- [ ] Official OAuth 2.0 `SlackProvider` implementation (for public/approved Slack App distribution)

### 2. Channels, DMs & Navigation — **Done**
- [x] Public channels, private channels, DMs, and group DMs (MPIMs) with unread & mention badges
- [x] Starred / custom sidebar sections, channel filtering, Unreads-only toggle, mute/leave/join/browse channels, and New DM picker
- [x] Resizable left & right sidebars (persisted widths + double-click reset)
- [x] Unified Back / Forward navigation history across channels, DMs, sidebar views, and Settings
- [x] Channel details panel with inline **Add / Edit Topic** (`conversations.setTopic`) and **Add / Edit Description** (`conversations.setPurpose`)
- [x] Channel sub-tabs: Messages, Pins (list/pin/unpin), Bookmarks, and Channel Files
- [x] Sidebar views: Unreads, Threads overview, Drafts, Saved items, DMs, Activity, Files, and Directories
- [ ] Create new channel & invite/remove channel members UI
- [ ] Drag-and-drop custom sidebar section ordering

### 3. Messaging, Rich Composer & Reactions — **Done**
- [x] Virtualized message timeline with automatic scroll-to-top pagination (seamlessly bridges into >90-day local SQLite archive)
- [x] WYSIWYG rich-text composer (both main channel & right-sidebar Thread panel):
  - [x] Inline autocomplete for `@user`, `@here`/`@channel`/`@everyone`, `#channel`, `:emoji`, and `/` slash commands
  - [x] Live formatting toolbar & shortcuts (`⌘B`, `⌘I`, `⌘⇧X`, `⌘⇧C`, `⌘⇧U`, `⌘⇧7/8/9`, blockquote, code block) with active-state highlights
  - [x] Paste URL onto selected text to create a formatted link
  - [x] `+` menu with **Text snippet (`⌘⇧Enter`)** modal, file upload, clipboard paste, drag-and-drop files, and **Schedule send**
  - [x] Auto-saved per-channel drafts synced to SQLite
- [x] Block Kit & Markdown rendering: tables (`table` blocks), headings (`header` / `rich_text_heading`), code blocks with language bar + line numbers + Copy, blockquotes, lists, unfurls, and relative-link normalization
- [x] Full emoji engine (**1,870+ standard Slack emojis** via lazy-loaded `@emoji-mart/data` + 8 categories + search + recently used + skin tones `::skin-tone-2..6` + workspace custom emojis)
- [x] Optimistic emoji reactions on root messages & thread messages (portal-anchored picker)
- [x] Edit, delete, forward, pin, save, copy text, and copy link actions
- [x] External `http(s)` and `mailto:` links open in the OS default browser
- [ ] Live slash command execution (`/status`, `/remind`, `/invite`, `/topic`, `/mute`, `/leave`)
- [ ] Typing indicators & live presence (online/away green dots)
- [ ] Message reminders ("Remind me about this in 20m / 1h / tomorrow")
- [ ] Thread reply broadcast ("Also send to #channel" checkbox)
- [ ] Multi-file attachments in a single message & upload progress bar

### 4. Files & Rich In-App Previews — **Done**
- [x] Always-visible inline authenticated image previews (with bounded LRU `blob:` cache) & document thumbnails in chat
- [x] Click-to-preview modal everywhere (chat messages, channel Files tab, sidebar Files view) with **Reload** and **Full screen** mode:
  - [x] **Images** (zoom toggle)
  - [x] **PDF** (embedded viewer)
  - [x] **Excel (`.xlsx`/`.xls`/`.csv`/`.tsv`)** with full `exceljs` cell styling, workbook theme colors, borders, merged cells, column widths, row heights, horizontal scroll, and sheet tabs
  - [x] **Word (`.docx`)** rendered via `mammoth`
  - [x] **PowerPoint (`.pptx`)** slide deck viewer with Prev/Next & slide strip
  - [x] **Markdown (`.md`)** full GFM including tables & task lists + Raw toggle
  - [x] **HTML (`.html`/`.htm`)** sandboxed preview (scripts disabled) + Source toggle + Reload
  - [x] **Audio & Video** native players
  - [x] **TXT / JSON / Code** line-numbered viewer with JSON pretty-print & Copy
- [x] Unicode-safe downloads to `~/Downloads/SlackLite/` with automatic Finder / File Manager reveal
- [ ] Image/PDF annotation or multi-file gallery carousel (Prev/Next across files in the same message)

### 5. Search, Notifications, Themes & Telemetry — **Done**
- [x] Instant local SQLite FTS5 accent-insensitive search (>90-day history) merged with live Slack `search.messages`
- [x] Jump-to-message windowing (`get_messages_around`) with highlight flash
- [x] Native OS desktop notifications (macOS Notification Center / Windows Toast / Linux `notify-send`) + 15s background poller with `All messages` / `DMs & mentions` / `Off` and sound controls
- [x] Cozy vs Compact message density & multiple Slack theme presets
- [x] Live Resource Monitor (`⌘⇧M`) with Activity Monitor–accurate macOS `ri_phys_footprint`, CPU, network telemetry, and SQLite vacuum/optimize
- [x] Cross-platform app manifests & icons (`.icns`, `.ico`, Linux PNGs, `Info.plist`, `site.webmanifest`)
- [ ] **Phase A — Realtime WebSocket / RTM sync:** Replace 15s polling with persistent WebSocket event stream for sub-second message delivery, typing indicators, live presence, and instant reaction sync
- [ ] **Phase B — User Status, DND & Custom Preferences:** Set custom user status emoji/text/expiration, pause notifications (DND snooze), and per-channel notification overrides
- [ ] **Phase C — System Tray & Background Mode:** Menu bar / system tray icon with unread badge count, minimize-to-tray, and launch-at-login
- [ ] **Phase D — Audio/Video Huddles & Voice Clips:** Record & send audio/video clips directly from composer; join Slack Huddles (or deep-link handoff)
- [ ] **Phase E — Slack Canvas, Lists & Workflows:** View/edit Slack Canvases, Slack Lists, and trigger Workflow Builder shortcuts
- [ ] **Phase F — Auto-Updater & Signed Installers:** CI release pipeline producing signed macOS `.dmg`, Windows `.msi`/NSIS, and Linux `.deb`/`.AppImage` with `tauri-plugin-updater`

---

## Documentation

- [Architecture](docs/architecture.md)
- [Session Import](docs/session-import.md)
- [Local API Contracts](docs/api-contracts.md)
- [Local Database](docs/database.md)
- [Security](docs/security.md)

## Quick start (Bun + Rust)

Prerequisites:
- [Bun](https://bun.sh) >= 1.2
- [Rust](https://rustup.rs) stable toolchain
- Platform Tauri 2 prerequisites (Xcode Command Line Tools on macOS; WebView2 + MSVC on Windows; WebKitGTK + libsecret on Linux)

```bash
# Install JS/TS dependencies
bun install

# Run the desktop app in development mode
bun run dev

# Run frontend tests, typecheck, and production web build
bun test
bun run typecheck
bun run build:web

# Run Rust tests
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
```

## Workspace layout

```plaintext
slack-lite/
├── apps/desktop/          # Tauri 2 + React + TypeScript desktop client
├── packages/shared-types/ # Shared TypeScript contracts for Tauri IPC
└── docs/                  # Architecture, session import, API, DB, and security specs
```
