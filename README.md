<div align="center">
  <img src="site/assets/icon.svg" alt="Slack Lite" width="76" height="76" />
  <h1>Slack Lite</h1>
  <p>
    <strong>An ultra-lightweight (~35 MB RAM), local-first desktop Slack client.</strong><br />
    Built with Tauri 2, Rust, React 19, Tailwind CSS v4, and SQLite FTS5 — zero cloud backend.
  </p>

  <p>
    <img src="https://img.shields.io/badge/RAM-~35%20MB-2BAC76?style=flat-square" alt="RAM ~35 MB" />
    <img src="https://img.shields.io/badge/Installer-6.0%20MB%20DMG-4A154B?style=flat-square" alt="6 MB DMG" />
    <img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" />
    <img src="https://img.shields.io/badge/Rust-stable-CE422B?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
    <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Linux-555?style=flat-square" alt="Platforms" />
    <img src="https://img.shields.io/badge/Parity-8%2F8%20Phases-2BAC76?style=flat-square" alt="8/8 Phases Complete" />
  </p>

  <p>
    <a href="https://2tsoftwareapp.github.io/slack-lite/"><strong>Landing Page &amp; Launch Film</strong></a>
    &nbsp;·&nbsp;
    <a href="#downloads">Downloads</a>
    &nbsp;·&nbsp;
    <a href="#screenshots">Screenshots</a>
    &nbsp;·&nbsp;
    <a href="#resource-benchmark">Benchmarks</a>
    &nbsp;·&nbsp;
    <a href="#quick-start">Quick Start</a>
    &nbsp;·&nbsp;
    <a href="#architecture">Architecture</a>
    &nbsp;·&nbsp;
    <a href="#documentation">Docs</a>
  </p>

  <br />
  <img src="site/assets/screens/01-workspace.png" alt="Slack Lite desktop workspace" width="100%" />
</div>

<br />

> [!NOTE]
> **Policy notice:** Slack Lite imports a user-authorized local browser session (`d` cookie + `xoxc-` web token) for personal/internal local use, modeled after [2tsoftwareapp/slack-cli](https://github.com/2tsoftwareapp/slack-cli). All traffic goes directly to `https://*.slack.com` with zero third-party or cloud servers. Public distribution requires Slack's written approval of the authentication and API usage model.

---

## Why Slack Lite?

Official Slack Desktop ships a full Electron + Chromium runtime that routinely consumes **700 MB – 1.4 GB+** of RAM. Slack Lite pairs a native OS WebView with a compiled Rust backend and local SQLite FTS5 cache so you keep daily-driver Slack parity at a fraction of the footprint.

### Resource Benchmark

Measured on **macOS ARM64** via `proc_pid_rusage` (`ri_phys_footprint`, matching macOS Activity Monitor) during active multi-workspace browsing:

| Metric | Slack Lite (Tauri 2 + Rust) | Official Slack Desktop (Electron) |
| --- | --- | --- |
| **Physical RAM footprint** | **~35 MB** (25–35 MB release) | **700 MB – 1.4 GB+** (multi-process Chromium) |
| **Idle CPU usage** | **0.2% – 0.5%** | **2% – 6%** |
| **Installer bundle size** | **6.0 MB `.dmg`** (`10.35 MiB .app`) | **~250+ MB** |
| **Runtime engine** | Native OS WebView + Rust core | Bundled Chromium + Node.js |
| **Offline >90-day archive** | Local SQLite + accent-insensitive FTS5 | 90-day free-plan cutoff |
| **Telemetry / Cloud backend** | **None** (direct to `*.slack.com`) | Proprietary cloud telemetry |

*Tip: Open Slack Lite's built-in **Resource Monitor (`⌘⇧M`)** anytime to inspect live `ri_phys_footprint`, CPU, network telemetry, and per-workspace SQLite usage.*

---

## Screenshots

| Multi-Workspace Chat & Threads | Offline Accent-Insensitive FTS5 Search |
| :---: | :---: |
| <img src="site/assets/screens/01-workspace.png" alt="Workspace and messaging" width="100%" /> | <img src="site/assets/screens/02-search.png" alt="Unified search" width="100%" /> |
| **Styled Excel / Office / PDF Previews** | **Live Resource Monitor (`⌘⇧M`)** |
| <img src="site/assets/screens/03-excel.png" alt="Styled Excel preview" width="100%" /> | <img src="site/assets/screens/04-monitor.png" alt="Resource Monitor" width="100%" /> |

---

## Highlights

- **Sub-second Realtime & Offline Resilience** — Persistent Rust WebSocket RTM stream (`tokio-tungstenite`) for messages, edits, deletes, reactions, typing, presence, and multi-device read sync, backed by a durable SQLite FIFO outbox queue for both channel messages and thread replies.
- **Rich Messaging & Collaboration** — WYSIWYG composer (`@user`, `@subteam`, `#channel`, `:emoji`, `/slash`, Quick Polls, scheduled send, snippets, multi-file drag-and-drop), split view, Slack Connect, **Canvas** (TipTap v3 WYSIWYG), **Lists** (Table & Kanban), **Huddles**, **Voice/Video Clips**, **Workflow Builder**, interactive **Block Kit**, and opt-in **Local Ollama / BYOK AI Catch-up**.
- **Best-in-Class In-App File Previews** — Styled Excel (`.xlsx`/`.xls`/CSV via `exceljs`), PDF.js with in-document search, Word (`.docx`), PowerPoint (`.pptx`), GFM Markdown, sandboxed HTML, image lightbox, and multi-file gallery carousel.
- **Categorized Multi-View Settings & Display Controls** — Searchable 6-view Preferences shell with WCAG-verified themes, **Auto OS Light/Dark sync**, **8/10-hex Slack sidebar theme import**, **UI zoom (`⌘+`/`⌘-`/`⌘0`)**, **12h/24h clock format**, Cozy/Compact density, i18n (`en`/`vi`/`ja`), accessibility controls, and SQLite storage/cache controls.
- **Strict Local-First Security** — Credentials live exclusively in the OS Keychain (`ZeroizeOnDrop`, redacted `Debug` logs, zero secrets in React or SQLite). Browser profile imports (Chrome, Edge, Brave, Chromium, Firefox) require explicit consent and snapshot read-only.

<details>
<summary><strong>Full 12-Category Feature Parity Audit (all items implemented)</strong></summary>

#### 1. Authentication, Workspaces & Security
- [x] Browser detection & profile picker with explicit user consent (Chrome, Chromium, Edge, Brave, and **Mozilla Firefox**)
- [x] Native OS cookie decryption (Chromium) + unencrypted SQLite extraction (Firefox) + ephemeral Tauri Webview sign-in fallback
- [x] Multi-workspace switching & session health validation / auto-recovery
- [x] OS Keychain credential storage (`keyring`) + `ZeroizeOnDrop` & redacted `Debug` logs (zero secrets in React or SQLite)

#### 2. Real-Time Sync, Presence & Offline Resilience
- [x] Persistent WebSocket / RTM event stream (`tokio-tungstenite`) for sub-second messages, edits, deletes, reactions, typing indicators, presence updates, and multi-device read-cursor sync
- [x] Real-time typing indicators & multi-device read-cursor sync (`channel_marked` / `im_marked` / `group_marked`)
- [x] Automatic 15-second background polling fallback when WebSocket is disconnected
- [x] Local SQLite cache for instant cold-start rendering & >90-day offline archive
- [x] Live user presence dots & manual "Set yourself as active / away"
- [x] Durable SQLite offline outbox queue for channel messages and thread replies (FIFO replay on reconnect with Retry / Discard)

#### 3. Channels, DMs, Slack Connect & Sidebar Organization
- [x] Public/private channels, DMs, and group DMs (MPIMs) with unread & mention badges
- [x] Drag-and-drop custom sidebar sections (`users.channelSections.*`), channel filtering, Unreads-only toggle, mute/leave/join/browse, New DM picker
- [x] Resizable sidebars, responsive 900px shell width budget, and unified Back / Forward navigation history
- [x] Create/rename/convert/archive channels, inline Topic & Description editing, member management (`conversations.invite` / `kick`), and Bookmarks CRUD
- [x] Mark as unread (`Option+Click` + red `"New"` divider), per-channel notification overrides, **Slack Connect** (`EXT` badges & external invites), and **Split view**

#### 4. Messaging, Rich Composer & Formatting
- [x] Virtualized timeline with automatic scroll-to-top pagination bridging into >90-day SQLite archive
- [x] WYSIWYG composer (`@user`, `@subteam`, `#channel`, `:emoji`, `/slash`, formatting shortcuts, paste-to-link, text snippets, Quick Polls, Schedule send, auto-saved channel & thread drafts)
- [x] Block Kit & Markdown rendering (tables, headings, code blocks with language bar + Copy, blockquotes, lists, rich link unfurls, edit tooltips, system banners)
- [x] Live slash commands (`/status`, `/remind`, `/invite`, `/kick`, `/topic`, `/purpose`, `/mute`, `/leave`, `/shrug`, `/me`, `/dnd`, `/away`, `/active`, `/poll`, `/giphy`, third-party `chat.command`)
- [x] Scheduled & Sent messages management, multi-file uploads (up to 10 files + drag-and-drop), Jump to date calendar, optimistic delivery with rollback, and Composer Enter preference

#### 5. Threads, Later, Reminders & Activity
- [x] Right-sidebar Thread panel with WYSIWYG composer, thread broadcast (`reply_broadcast`), Follow/Unfollow notifications, and rich thread preview bars
- [x] Synced **Later** workflow (`In Progress` / `Archived` / `Completed` + due dates) and **Reminders** (`reminders.*`)
- [x] **Activity** feed filters (`All` / `Mentions` / `Threads` / `Reactions` / `Apps` / `Invitations`)

#### 6. Emoji, Reactions & GIFs
- [x] 1,870+ standard emojis (`@emoji-mart/data`), workspace custom emojis, skin tones, Jumbomoji, customizable 3 hover quick-reactions, who-reacted tooltip & modal
- [x] Custom emoji management (upload, alias, search, delete) and GIF picker / `/giphy`

#### 7. Files, Media & Rich In-App Previews
- [x] Inline authenticated image previews (bounded LRU `blob:` cache) & fullscreen preview modal
- [x] Images (lightbox zoom/pan/rotate), PDF.js (in-PDF search), styled Excel (`exceljs`), Word (`mammoth`), PowerPoint (`jszip`), GFM Markdown, sandboxed HTML, Audio/Video, TXT/JSON/Code
- [x] Multi-file gallery carousel, File Details slide-over (share/rename/delete), Voice & Video Clips with playback speed & transcripts, Unicode-safe downloads to `~/Downloads/SlackLite/`

#### 8. User Profiles, Status & Do Not Disturb (DND)
- [x] Interactive User Profile popover & accessible modal drawer, Edit own profile & avatar upload (`users.profile.set` / `users.setPhoto`)
- [x] Custom Status presets & expirations, DND snooze & recurring working-hours schedule

#### 9. Search & Local Archive
- [x] Instant local SQLite FTS5 (>90-day accent-insensitive) merged with live Slack `search.messages`
- [x] Modifier autocomplete (`from:`, `in:`, `has:`, `is:`, `before:`, `after:`, `on:`, `-exclude`), filter chips, unified Files/Channels/People/Canvases search, in-channel Find (`⌘F`), and Markdown/JSON/CSV archive export

#### 10. Notifications, System Tray & OS Integration
- [x] Native OS notifications with click-to-jump, `"My Keywords"` triggers, System Tray / Menu Bar unread count & quick menu, Dock / Taskbar badge, launch-at-login & start minimized
- [x] `slack://` deep link handler, in-app auto-updater (`tauri-plugin-updater`), and cross-platform CI installer workflow

#### 11. Apps, Block Kit, Huddles, Canvas, Lists & Workflows
- [x] Interactive Block Kit actions (`blocks.actions`), App Modals (`views.submit`), and App Home tabs (`apps.views.get`)
- [x] Huddles dock, named Slack Canvas tabs (TipTap v3 WYSIWYG), Slack Lists (Table & Kanban), Workflow Builder triggers, and opt-in Local Ollama / BYOK AI Catch-up

#### 12. Preferences, Accessibility, Shortcuts & Telemetry
- [x] Categorized 6-view Settings shell (`Appearance & Display`, `Notifications & Tray`, `Messages & Emoji`, `AI & Catch-Up`, `Workspaces & Sessions`, `System & Diagnostics`) with quick filter & `<Activity>` state preservation
- [x] Auto OS Light/Dark sync, custom Slack sidebar hex theme import, UI zoom (`⌘+`/`⌘-`/`⌘0`), 12h/24h clock format, Cozy/Compact density, WCAG-verified presets
- [x] Power-user shortcuts (`⌘K`, `⌘F`, `⌘⇧D`, `⌘[`/`⌘]`, `Option+↑/↓`, `Esc`/`Shift+Esc`, `⌘1..9`, `↑` edit last, `⌘⇧M`), accessibility (reduce motion, pause GIFs, high contrast, ARIA live regions), i18n (`en`/`vi`/`ja`), and cache/SQLite storage controls

</details>

---

## Implementation Roadmap (8 / 8 Complete)

| Phase | Status | Focus Area | Key Deliverables |
| --- | :---: | --- | --- |
| **Phase 1** | ✅ Done | **Realtime WebSocket / RTM Sync** | Persistent Rust WebSocket client, live events, typing, presence, multi-device read sync, SQLite offline outbox |
| **Phase 2** | ✅ Done | **Daily Messaging & Thread Polish** | Mark unread, `@subteam`, slash commands, scheduled/sent, multi-file upload, jump-to-date, Quick Polls, thread broadcast, `↑` edit-last |
| **Phase 3** | ✅ Done | **User Profiles, Status & DND** | Per-channel notification overrides, profile popover/drawer, custom Status, DND schedule, edit profile, My Keywords, deep-jump |
| **Phase 4** | ✅ Done | **Channel & Sidebar Management** | Channel CRUD, member management, Bookmarks CRUD, drag-and-drop sections, Slack Connect, split view |
| **Phase 5** | ✅ Done | **Reminders, Later & Power Search** | Synced Later & Reminders, unified search + modifier chips, `⌘F`, archive export, gallery carousel, lightbox, PDF.js search |
| **Phase 6** | ✅ Done | **System Tray, Native OS & Distribution** | Menu bar tray, Dock/Taskbar badge, launch-at-login, `slack://` deep links, auto-updater, multi-platform CI release workflow |
| **Phase 7** | ✅ Done | **Interactive Apps & Block Kit** | Live `chat.command`, interactive Block Kit actions, App Modals, App Home tabs, custom emoji manager, GIF picker / `/giphy` |
| **Phase 8** | ✅ Done | **Media, Collaboration & Display** | Clips, Huddles, Canvas, Lists, Workflows, Local/BYOK AI Catch-up, multi-view Settings, OS theme sync, hex import, UI zoom, 12h/24h clock, a11y, i18n, storage controls |

---

## Downloads

Pre-built installers for all 4 desktop targets are produced automatically by [`.github/workflows/release.yml`](.github/workflows/release.yml):

| Platform | Architecture | Artifacts | Requirements |
| --- | --- | --- | --- |
| **macOS** | Apple Silicon (`aarch64`) | `.dmg`, `.app` | macOS 12+ |
| **macOS** | Intel (`x86_64`) | `.dmg`, `.app` | macOS 12+ |
| **Windows** | `x86_64` | `.msi`, NSIS `.exe` | Windows 10/11 (WebView2) |
| **Linux** | `x86_64` | `.AppImage`, `.deb`, `.rpm` | WebKitGTK 4.1 + `libsecret` |

Download from **[GitHub Releases](https://github.com/2tsoftwareapp/slack-lite/releases/latest)** or trigger a fresh all-platform build from **Actions → Build & Release All-Platform Artifacts**.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Desktop Shell** | Tauri 2, native OS WebView (WKWebView / WebView2 / WebKitGTK), System Tray, Deep Links, Auto-Updater |
| **Backend Core** | Rust (stable), `tokio`, `tokio-tungstenite`, `reqwest`, `sqlx` (SQLite WAL + FTS5), `keyring`, `zeroize`, `sysinfo` |
| **Frontend UI** | React 19.3 (`<Activity>`), TypeScript 5.8, Tailwind CSS v4, Lucide Icons, TipTap v3, PDF.js, ExcelJS, Mammoth |
| **State & Forms** | Zustand (`immer`) for live chat/RTM state, TanStack Query for panel CRUD, TanStack Form + Zod for validation |
| **Tooling** | Bun (package manager, test runner, scripts), Vite 6, Biome (formatting & import sorting), Cargo / `rustfmt` |

---

## Architecture

```mermaid
flowchart LR
    Browser["Local Browser\n(Chrome / Edge / Brave / Chromium / Firefox)"] -->|"Explicit consent\nRead-only snapshot"| SessionMgr["Rust Session Manager\n(session/)"]
    Webview["Ephemeral Webview\n(fallback sign-in)"] -->|"localConfig_v2 + d cookie"| SessionMgr
    SessionMgr -->|"OS Keychain only"| Keychain["OS Keychain"]
    Keychain -->|"Rust-only credentials"| Provider["BrowserSessionProvider"]
    Provider <-->|"HTTPS slack.com/api/*"| Slack["Slack Web API"]
    Provider <-->|"WSS RTM stream"| Realtime["Realtime Engine\n(realtime/)"]
    Provider <-->|"Cache, FTS5 & Outbox"| SQLite["Local SQLite\n(sqlx WAL)"]
    Commands["Tauri IPC Commands"] <--> Provider
    Commands <--> SQLite
    React["React 19 + Zustand + TanStack Query\n(Zero secrets)"] <-->|"Typed tauriApi"| Commands
```

### Workspace Layout

```plaintext
slack-lite/
├── apps/desktop/
│   ├── src/                   # React 19 frontend (features/, stores/, services/tauri/, theme/)
│   └── src-tauri/src/         # Rust backend (commands/, database/, metrics/, realtime/, session/, slack/)
├── packages/shared-types/     # Domain-split TypeScript IPC contracts synchronized with Rust DTOs
├── docs/                      # Architecture, session import, API contracts, DB schema, security specs
├── site/                      # GitHub Pages landing page (https://2tsoftwareapp.github.io/slack-lite/)
└── video/                     # Remotion launch film project
```

---

## Quick Start

### Prerequisites

- **[Bun](https://bun.sh) ≥ 1.2** *(used exclusively for all JS/TS commands)*
- **[Rust](https://rustup.rs) stable toolchain**
- **Platform Tauri 2 dependencies:**
  - **macOS:** Xcode Command Line Tools (`xcode-select --install`)
  - **Windows:** Visual Studio C++ Build Tools + WebView2 Runtime
  - **Linux (Ubuntu/Debian):** `sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libsecret-1-dev`

### Run Locally

```bash
git clone https://github.com/2tsoftwareapp/slack-lite.git
cd slack-lite
bun install

# Launch desktop app in development mode
bun run dev
```

### Available Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start Tauri 2 desktop app with Vite HMR |
| `bun run dev:web` | Start Vite frontend dev server only |
| `bun run build` | Build native desktop installer for the current OS (`.dmg` / `.msi` / `.deb` / `.AppImage`) |
| `bun run build:web` | Run TypeScript check + production Vite frontend bundle |
| `bun test` | Run frontend unit test suite (**299 tests** across 60 files) |
| `bun run typecheck` | Type-check `packages/shared-types` and `apps/desktop` |
| `bun run test:rust` | Run Rust backend test suite (**73 tests**) |
| `bun run check:rust` | Run `cargo check` on the Rust backend |

---

## Troubleshooting

- **macOS Keychain prompt during browser import:** Reading `<Browser> Safe Storage` triggers a native macOS Keychain consent prompt. If declined, choose the built-in **Ephemeral Webview Sign-in** fallback.
- **Windows Chromium v127+ (`v20` App-Bound Encryption):** Slack Lite detects `v20`-encrypted cookies cleanly without bypassing OS protections and routes you to the **Ephemeral Webview Sign-in** fallback.
- **Linux secret storage:** Ensure a Secret Service daemon (`gnome-keyring` or `kwallet`) and `libsecret-1-dev` are installed.
- **Signed updater builds in CI:** Local `bun run build` works out of the box without signing keys. To publish signed updater artifacts via `.github/workflows/release.yml`, set `TAURI_SIGNING_PRIVATE_KEY` (and optional Apple notarization secrets) in GitHub repository secrets.

---

## Documentation

- [Architecture](docs/architecture.md) — Frontend/backend boundaries, hybrid state model, and RTM sync
- [Session Import](docs/session-import.md) — Browser discovery, cookie decryption, and Webview fallback
- [Local API Contracts](docs/api-contracts.md) — Typed Tauri IPC commands and DTO contracts
- [Local Database](docs/database.md) — SQLite WAL schema, FTS5 search, drafts, and offline outbox
- [Security Model](docs/security.md) — Keychain invariants, zeroized credentials, and host-checked downloads
