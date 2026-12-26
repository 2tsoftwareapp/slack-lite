# SlackLite

Local-first desktop Slack client built with **Tauri 2**, **React 19 + TypeScript**, **Tailwind CSS v4**, **Zustand**, **Rust**, and **SQLite**.

> **Important policy notice:** SlackLite imports a user-authorized local browser session (`d` cookie + `xoxc-` web token) for personal/internal local use, modeled after [2tsoftwareapp/slack-cli](https://github.com/2tsoftwareapp/slack-cli). Public distribution still requires Slack's written approval of the authentication and API usage model.

## Features

- **Official Slack-style chat composer (main & thread panels):** WYSIWYG rich-text editor with inline `@user` / `@here` / `@channel` / `#channel` / `:emoji` / `/` slash autocomplete, live formatting toolbar & keyboard shortcuts (`⌘B`, `⌘I`, `⌘⇧X`, `⌘⇧C`, `⌘⇧U`, `⌘⇧7/8/9`), paste-URL-onto-selected-text linking, `+` menu with **Text snippet (`⌘⇧Enter`)** and file upload, clipboard paste & drag-and-drop files, and scheduled messages.
- **Full emoji & reactions support:** All **1,870+ standard Slack emojis** (`@emoji-mart/data`) with 8 categories, keyword search, recently used, skin tones (`::skin-tone-2`..`6`), and workspace custom emojis for both reactions (root & thread messages with optimistic updates) and inline message sending.
- **Rich Block Kit & Markdown rendering:** Renders Slack Block Kit `table`, `header`, `markdown`, `rich_text_heading`, `rich_text_preformatted`, and standard Slack mrkdwn with language-labeled code blocks (line numbers + Copy), GFM tables, quotes, lists, and relative-link normalization.
- **Always-visible inline image & rich file previews:** Authenticated inline image and document thumbnails in chat; full-size & fullscreen preview modal with Reload support for **Images**, **PDF**, **Word (`.docx`)**, **Excel (`.xlsx`/`.xls`/`.csv` with full cell styles, theme colors, merged cells, and horizontal scroll)**, **PowerPoint (`.pptx` slides)**, **Markdown (GFM tables)**, **HTML (sandboxed + Source toggle)**, **Audio**, **Video**, and **TXT / JSON / Code**, plus Unicode-safe downloads with automatic Finder/File Manager reveal.
- **External browser links:** All `http(s)` and `mailto:` links open directly in the OS default browser via Rust IPC.
- **Native OS desktop notifications & live polling:** 15s background poller updates unread/mention badges, auto-refreshes the open channel, and pushes native OS notifications (macOS Notification Center / Windows Toast / Linux `notify-send`) with `All messages` / `DMs & mentions` / `Off` and sound controls.
- **Workspace ergonomics:** Auto-load older messages when scrolling up (seamlessly bridging past Slack's 90-day retention window into local SQLite archive), resizable left & right sidebars (persisted widths + double-click reset), unified Back/Forward navigation across channels, sidebar views, and Settings, plus live RSS/CPU/storage diagnostics.

## Architecture highlights

- **No cloud backend** — no hosted OAuth server, no remote database, no account system.
- **Browser-session import** — detects Chromium-based browsers (Google Chrome, Chromium, Microsoft Edge, Brave), lets the user pick a profile with explicit consent, snapshots `Cookies` safely, decrypts the `d` cookie natively via OS secure storage, and bootstraps per-workspace `xoxc-` tokens over HTTPS (with an ephemeral Tauri Webview sign-in fallback when OS protections or missing sessions prevent direct import).
- **Secrets stay in Rust + OS Keychain** — tokens and cookies are never stored in SQLite, never written to logs, and never returned to React.
- **Provider abstraction** — all Slack operations run through a `SlackProvider` trait so official OAuth and browser-session modes remain cleanly separated.
- **Local SQLite cache** — workspaces, conversations, messages, FTS5 search index, sync cursors, and drafts live locally on disk.
- **Memory target** — under 200 MB RAM in normal usage (live Activity Monitor–accurate physical footprint telemetry built into the app).

## Resource benchmark: SlackLite vs Official Slack (macOS ARM64)

Measured with macOS `vmmap` / `proc_pid_rusage` (`ri_phys_footprint`, matching macOS Activity Monitor) during active multi-workspace browsing:

| Metric | SlackLite (Tauri 2 + Rust) | Official Slack Desktop (Electron) |
| --- | --- | --- |
| **Physical RAM footprint** | **~35 MB** (peak ~35 MB in dev; ~25–35 MB release) | **~700 MB – 1.4 GB+** (multi-process Chromium) |
| **Idle CPU usage** | **~0.2% – 0.5%** | **~2% – 6%** |
| **Initial JS startup bundle** | **566 kB** (`160 kB` gzip; heavy viewers lazy-loaded) | **Multi-MB Electron + Chromium bundle** |
| **Runtime engine** | Native OS WebView + compiled Rust core | Bundled Chromium + Node.js runtime |
| **Offline >90-day archive** | Local SQLite + accent-insensitive FTS5 search | 90-day free-plan cutoff |

*Note: On macOS, SlackLite's built-in Resource Monitor (`⌘⇧M`) reports `ri_phys_footprint` (matching Activity Monitor) rather than raw RSS, which otherwise includes ~90 MB of shared macOS system frameworks.*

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
