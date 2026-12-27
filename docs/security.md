# Security Model

## Core invariants

1. **Zero cloud transmission:** Browser cookies, Slack tokens, and message payloads are sent **only** to `https://*.slack.com` over TLS. SlackLite has no telemetry server, OAuth proxy, or cloud backend.
2. **Explicit user consent:** SlackLite never reads or decrypts browser cookies automatically on launch. The user must explicitly pick a browser profile and confirm import (enforced in Rust via `consent_granted: bool`).
3. **No secrets in React:** All Tauri IPC DTOs omit `token`, `d_cookie`, and `cookie_header`. The React layer only receives workspace IDs, names, domains, user display names, and boolean/status metadata.
4. **No secrets in SQLite:** Credentials are persisted exclusively in the OS Keychain (`keyring` crate: macOS Keychain, Windows Credential Manager, Linux Secret Service) under the `com.slacklite.desktop` service namespace in release builds. (A `0600` local dev file is strictly gated to `cfg!(debug_assertions)`.)
5. **No secrets in logs:** Credential structs implement custom `Debug` (`"[REDACTED]"`) and `ZeroizeOnDrop` via the `zeroize` crate so tokens/cookies cannot leak into `tracing` logs or linger in memory buffers.
6. **Safe browser profile access:** Chromium `Cookies` and Firefox `cookies.sqlite` databases are snapshotted read-only into an ephemeral `0700` temp directory that is deleted immediately after import (including on error). SlackLite never writes to the user's browser profile.
7. **Host-restricted file downloads & previews:** Both `download_file` and `fetch_file_preview` enforce strict redirect validation: only `https://slack.com` and `https://*.slack.com` hosts are followed with cookies attached (up to 5 redirects), preventing credential leakage to third-party origins. In-app preview fetches are capped at 25 MB, and HTML/Word previews render inside `sandbox=""` iframes with scripts disabled.
8. **Restricted OS launchers:** `open_external_url` allows only `http://`, `https://`, and `mailto:` schemes; `reveal_in_file_manager` canonicalizes the target path and refuses any path outside `~/Downloads/SlackLite`.
9. **Opt-in Local / BYOK AI Catch-up:** AI summaries are disabled by default and only call the user's explicitly configured local Ollama/LM Studio or BYOK endpoint when triggered — never a SlackLite cloud server.
10. **Session expiration & revocation:** Auth failures (`invalid_auth`, `not_authed`, `token_revoked`, `token_expired`, `account_inactive`, `org_login_required`) transition the session to `expired` and require explicit user re-authentication.

## Platform-specific browser protections

- **macOS:** Reading `<Browser> Safe Storage` from macOS Keychain triggers a native OS consent dialog. If denied, SlackLite surfaces a clear explanation and offers the ephemeral Tauri Webview sign-in fallback.
- **Windows:** Chromium v127+ introduced App-Bound Encryption (`v20` cookie prefix), which restricts decryption to the browser's elevated service. SlackLite detects `v20` without attempting any bypass and offers the ephemeral Tauri Webview sign-in fallback.
- **Linux:** Reads `v11` passwords via Secret Service (`libsecret`) or `v10` (`peanuts`).

## Policy & distribution note

Using imported browser cookies and `xoxc-` tokens is distinct from Slack's official OAuth integration. SlackLite isolates browser-session authentication inside `BrowserSessionProvider` behind `SlackProvider` so an approved official integration can be plugged in cleanly. Public distribution requires Slack's written approval.
