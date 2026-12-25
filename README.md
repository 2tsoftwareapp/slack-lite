# SlackLite

Local-first desktop Slack client built with **Tauri 2**, **React + TypeScript**, **Tailwind CSS**, **Zustand**, **Rust**, and **SQLite**.

> **Important policy notice:** SlackLite imports a user-authorized local browser session (`d` cookie + `xoxc-` web token) for personal/internal local use, modeled after [2tsoftwareapp/slack-cli](https://github.com/2tsoftwareapp/slack-cli). Public distribution still requires Slack's written approval of the authentication and API usage model.

## Architecture highlights

- **No cloud backend** — no hosted OAuth server, no remote database, no account system.
- **Browser-session import** — detects Chromium-based browsers (Google Chrome, Chromium, Microsoft Edge, Brave), lets the user pick a profile with explicit consent, snapshots `Cookies` safely, decrypts the `d` cookie natively via OS secure storage, and bootstraps per-workspace `xoxc-` tokens over HTTPS (with an ephemeral Tauri Webview sign-in fallback when OS protections or missing sessions prevent direct import).
- **Secrets stay in Rust + OS Keychain** — tokens and cookies are never stored in SQLite, never written to logs, and never returned to React.
- **Provider abstraction** — all Slack operations run through a `SlackProvider` trait so official OAuth and browser-session modes remain cleanly separated.
- **Local SQLite cache** — workspaces, conversations, messages, sync cursors, and drafts live locally on disk.
- **Memory target** — under 200 MB RAM in normal usage (live process RSS telemetry included in the app).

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

# Run frontend typecheck & tests
bun run typecheck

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
