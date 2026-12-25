# Session Import Design

SlackLite's session import adapts the proven local workflow from [2tsoftwareapp/slack-cli](https://github.com/2tsoftwareapp/slack-cli) (`src/chrome.js`, `src/session.js`) to pure Rust + Tauri 2 without bundling Node or Playwright.

## 1. Supported browsers (Milestone 1)

Milestone 1 targets Chromium-family browsers, which share the `Local State` + `Network/Cookies` (or `Cookies`) storage structure:

| Browser | macOS Data Dir | Windows Data Dir | Linux Data Dir |
| --- | --- | --- | --- |
| Google Chrome | `~/Library/Application Support/Google/Chrome` | `%LOCALAPPDATA%\Google\Chrome\User Data` | `~/.config/google-chrome` |
| Chromium | `~/Library/Application Support/Chromium` | `%LOCALAPPDATA%\Chromium\User Data` | `~/.config/chromium` |
| Microsoft Edge | `~/Library/Application Support/Microsoft Edge` | `%LOCALAPPDATA%\Microsoft\Edge\User Data` | `~/.config/microsoft-edge` |
| Brave | `~/Library/Application Support/BraveSoftware/Brave-Browser` | `%LOCALAPPDATA%\BraveSoftware\Brave-Browser\User Data` | `~/.config/BraveSoftware/Brave-Browser` |

Firefox (`profiles.ini` + `cookies.sqlite`) will be added as a separate `BrowserFamily::Firefox` adapter in a follow-up phase.

## 2. Profile discovery & Slack session detection

1. Scan platform candidate directories for each supported browser. A browser is considered installed if its data directory contains `Local State` or at least one profile directory (`Default`, `Profile N`).
2. Parse `Local State` (`profile.info_cache`, `profile.last_used`) to display human-readable profile names and prioritize the last-used profile.
3. Locate `Network/Cookies` (modern Chromium) or `Cookies` (legacy) inside each profile.
4. Safely snapshot the SQLite database (using SQLite's online backup API via `rusqlite`, falling back to copying the DB + `-wal`/`-shm`/`-journal` sidecars into a `0700` temp directory) so we never lock or corrupt a running browser.
5. Run a read-only query:
   ```sql
   SELECT COUNT(*) FROM cookies WHERE host_key LIKE '%slack.com';
   ```
   Profiles with Slack cookies are highlighted in the UI. **No decryption occurs until the user explicitly selects a profile and clicks Import.**

## 3. Two-tier import flow

### Tier 1: Native Rust cookie decrypt + HTTP token bootstrap (Fast path)

1. Copy the selected profile's `Cookies` DB (via safe snapshot) and `Local State` into a private temporary directory.
2. Read the `d` cookie row (`host_key LIKE '%slack.com' AND name = 'd'`, non-expired, preferring `.slack.com`).
3. Decrypt `encrypted_value` using platform-native Chromium key derivation:
   - **macOS (`v10`):** Read browser's Safe Storage password from macOS Keychain (e.g. `Chrome Safe Storage` / `Chrome`, `Brave Safe Storage` / `Brave`, `Microsoft Edge Safe Storage` / `Microsoft Edge`, `Chromium Safe Storage` / `Chromium`), derive 16-byte AES key via `PBKDF2-HMAC-SHA1(password, salt="saltysalt", iterations=1003)`, decrypt AES-128-CBC with IV `0x20 * 16`, unpad PKCS#7, and strip Chromium's 32-byte host-key SHA-256 prefix when DB meta version >= 24.
   - **Linux (`v11` / `v10`):** Retrieve password from Secret Service (`libsecret` / GNOME Keyring) for `v11` or fallback `"peanuts"` for `v10`, derive key via `PBKDF2-HMAC-SHA1(..., iterations=1)`, decrypt AES-128-CBC with IV `0x20 * 16`, strip 32-byte hash prefix when meta version >= 24.
   - **Windows (`v10` / `v20`):** Base64-decode `os_crypt.encrypted_key` from `Local State`, strip `DPAPI` prefix, unprotect with `CryptUnprotectData`, decrypt AES-256-GCM (12-byte nonce + ciphertext + 16-byte tag). Note: `v20` (Chrome App-Bound Encryption) cannot be decrypted outside Chrome's elevated service — SlackLite detects `v20` cleanly and guides the user directly to Tier 2.
4. Bootstrap `xoxc-` workspace tokens over HTTPS (`reqwest`):
   - `GET https://app.slack.com/client` with `Cookie: d=<value>` and a desktop browser `User-Agent`.
   - Extract embedded `xoxc-[A-Za-z0-9-]+` tokens and workspace metadata from the Slack boot response (and `GET https://app.slack.com/auth?app=client` / workspace redirects if needed).
5. Validate every discovered `xoxc-` token via `POST https://slack.com/api/auth.test` with `token=<xoxc->` and `Cookie: d=<value>`.
6. Zeroize temporary secret buffers, delete the temp snapshot directory, store validated credentials in OS Keychain, and persist only non-sensitive workspace metadata in SQLite.

### Tier 2: Ephemeral Tauri Webview sign-in fallback

When direct cookie decryption is unavailable (e.g., Windows `v20` App-Bound Encryption, Keychain prompt denied, browser profile empty, or `d` cookie expired):

1. User clicks **Sign in with Slack Window** (explicit consent).
2. Rust spawns an ephemeral Tauri `WebviewWindow` pointed at `https://app.slack.com/client` with an isolated initialization script that watches `localStorage.getItem('localConfig_v2')` for valid `xoxc-` tokens.
3. Once authenticated, the Rust backend reads the `d` cookie from the webview cookie store + the `xoxc-` tokens from the boot payload, validates them via `auth.test`, saves them to OS Keychain, and immediately closes and clears the ephemeral webview.

## 4. Validation, expiration & disconnect

- **Startup / on-demand validation (`validate_session`):** Calls `auth.test` for the active workspace and inspects `d` cookie expiry metadata.
- **Auth error classification:** Matches `slack-cli`: `invalid_auth`, `not_authed`, `token_revoked`, `token_expired`, `account_inactive`, `org_login_required`.
- **Expired session UX:** Marks session as `expired` in UI state and prompts the user to re-import from their browser or sign in again.
- **Disconnect (`disconnect_workspace`):** Removes workspace credentials from OS Keychain and deletes cached workspace data from SQLite.
