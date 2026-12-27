# Slack Lite

Local-first desktop Slack client built with **Tauri 2**, **React 19 + TypeScript**, **Tailwind CSS v4**, **Zustand**, **Rust**, and **SQLite**.

🌐 **Landing Page & Launch Film:** [https://2tsoftwareapp.github.io/slack-lite/](https://2tsoftwareapp.github.io/slack-lite/)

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

## Feature Parity Audit (Slack Lite vs Official Slack)

> Complete audit of official Slack Desktop capabilities vs **Slack Lite**.
> Legend: `[x]` Implemented · `[ ]` Not yet implemented (tracked in the [Implementation Roadmap](#implementation-roadmap) below).

### 1. Authentication, Workspaces & Security
- [x] Browser detection & profile picker with explicit user consent (Chrome, Chromium, Edge, Brave, and **Mozilla Firefox**)
- [x] Native OS cookie decryption (Chromium) + unencrypted SQLite extraction (Firefox) + ephemeral Tauri Webview sign-in fallback
- [x] Multi-workspace switching & session health validation / auto-recovery
- [x] OS Keychain credential storage (`keyring`) + `ZeroizeOnDrop` & redacted `Debug` logs (zero secrets in React or SQLite)

### 2. Real-Time Sync, Presence & Offline Resilience
- [x] Persistent WebSocket / RTM event stream (`tokio-tungstenite`) for sub-second messages, edits, deletes, reactions, typing indicators, presence updates, and multi-device read-cursor sync
- [x] Real-time typing indicators (`"Alice is typing…"`) in channels & DMs
- [x] Real-time multi-device read-cursor sync (`channel_marked` / `im_marked` / `group_marked`)
- [x] Automatic 15-second background polling fallback when WebSocket is disconnected
- [x] Local SQLite cache for instant cold-start rendering & >90-day offline archive
- [x] Offline / API error recovery banners with manual refresh
- [x] Live user presence dots in sidebar & manual "Set yourself as active / away"
- [x] Offline message outbox queue (compose while offline, persisted in local SQLite `outbox` table, auto-sends FIFO on reconnect with manual Retry / Discard)

### 3. Channels, DMs, Slack Connect & Sidebar Organization
- [x] Public channels, private channels, DMs, and group DMs (MPIMs) with unread & mention badges
- [x] Starred / custom sidebar sections, channel filtering, Unreads-only toggle, mute/leave/join/browse channels, and New DM picker
- [x] Resizable left & right sidebars (persisted widths + double-click reset)
- [x] Unified Back / Forward navigation history across channels, DMs, sidebar views, and Settings
- [x] Channel details panel with inline **Add / Edit Topic** (`conversations.setTopic`) and **Add / Edit Description** (`conversations.setPurpose`)
- [x] Channel sub-tabs: Messages, Pins (list/pin/unpin), Bookmarks (view), and Channel Files
- [x] Sidebar views: Unreads, Threads overview, Drafts, Saved items, DMs, Activity, Files, and Directories
- [x] **Create new channel** (public/private), rename, convert public ↔ private, and archive/unarchive channel
- [x] **Channel member management** (member list with live presence, invite workspace users via `conversations.invite`, remove members via `conversations.kick`)
- [x] **Bookmarks CRUD** (add, edit, and delete channel bookmarks synced via `bookmarks.add` / `bookmarks.edit` / `bookmarks.remove`)
- [x] **Drag-and-drop sidebar sections** (create/rename/delete custom sections synced with Slack `users.channelSections.*`, drag channels between sections, sort alphabetically / recent / priority)
- [x] **Mark as unread** from any specific message (`Option+Click` / message menu → `conversations.mark`) + red `"New"` unread divider line
- [x] **Per-channel notification overrides** (`Default` / `All messages` / `Mentions` / `Nothing`, independent of Mute, wired into both WebSocket & poller notifications)
- [x] **Slack Connect** external org `EXT` badges, external organization banner, invite external partners (`conversations.inviteShared`), and accept/decline pending invites (`conversations.listConnectInvites` / `acceptSharedInvite` / `declineSharedInvite`)
- [x] **Split view / multi-window** (resizable side-by-side secondary channel/DM pane with independent composer, Swap with main, and sidebar context menu)

### 4. Messaging, Rich Composer & Formatting
- [x] Virtualized message timeline with automatic scroll-to-top pagination (seamlessly bridges into >90-day local SQLite archive)
- [x] WYSIWYG rich-text composer (main channel & right-sidebar Thread panel):
  - [x] Inline autocomplete for `@user`, `@here`/`@channel`/`@everyone`, `#channel`, `:emoji`, and `/` slash commands
  - [x] Live formatting toolbar & shortcuts (`⌘B`, `⌘I`, `⌘⇧X`, `⌘⇧C`, `⌘⇧U`, `⌘⇧7/8/9`, blockquote, code block) with active-state highlights
  - [x] Paste URL onto selected text to create a formatted link
  - [x] `+` menu with **Text snippet (`⌘⇧Enter`)** modal, file upload, clipboard paste, drag-and-drop files, and **Schedule send**
  - [x] Auto-saved per-channel drafts synced to SQLite
- [x] Block Kit & Markdown rendering: tables (`table` blocks), headings (`header` / `rich_text_heading`), code blocks with language bar + line numbers + Copy, blockquotes, lists, unfurls, and relative-link normalization
- [x] Edit, delete, forward, pin, save, copy text, and copy link actions
- [x] External `http(s)` and `mailto:` links open in the OS default browser
- [x] DND notice banner in DM composer (`"User has paused their notifications"`)
- [x] **User Groups (`@subteam`)** autocomplete (`usergroups.list`), interactive highlight pills (`<!subteam^id|@handle>`), and member preview popover
- [x] **Live slash command execution** (`/status`, `/remind`, `/invite`, `/kick`, `/topic`, `/purpose`, `/mute`, `/leave`, `/shrug`, `/me`, `/dnd`, `/away`, `/active`, plus third-party `chat.command` forwarding)
- [x] **Scheduled messages management** (view, edit, reschedule, cancel, or send-now in Drafts & sent via `chat.scheduledMessages.list` / `deleteScheduledMessage` / `scheduleMessage`)
- [x] **Sent messages history** tab inside Drafts & sent (local SQLite query with 1-click jump to message)
- [x] **Multi-file attachments** in a single message (up to 10 files via multi-select or full-window OS/HTML5 drag-and-drop) + upload progress bar + cancel upload + per-file captions
- [x] **Jump to date** picker (click date divider → Most recent / Yesterday / Last week / Last month / The very beginning / custom themed monthly calendar grid)
- [x] **Optimistic message delivery** (instant send, edit, delete & reactions with automatic rollback, Retry/Dismiss on failure, and instant per-workspace sidebar cache switching)
- [x] **Rich link unfurl cards** (collapsible previews, dismiss unfurl persisted locally, inline quote card when pasting a Slack message link with 1-click jump)
- [x] **Edit history tooltip** (`(edited)` hover tooltip with formatted date, time & relative age) & **rich system event banners** (join/leave/topic/purpose/pin/rename/archive)
- [x] **Composer Enter behavior** preference (`Enter` sends vs `Enter` inserts new line with `⌘Enter`/`Ctrl+Enter` send, persisted in Settings)
- [x] **Quick Polls** inside channels (interactive reaction-backed poll cards via composer `+ → Quick poll` modal or `/poll "Question" "Opt 1" "Opt 2"`)

### 5. Threads, Later (Saved Items), Reminders & Activity
- [x] Right-sidebar Thread panel with full WYSIWYG composer & reactions
- [x] Threads overview, Saved items, and Activity sidebar views
- [x] **Thread broadcast** (`"Also send to #channel"` checkbox when replying in a thread → `chat.postMessage` with `reply_broadcast: true`, optimistic sync to both thread & channel)
- [x] **Follow / Unfollow thread** notifications toggle (Thread panel header bell toggle + message context menu, persisted per workspace and wired into real-time desktop notifications)
- [x] **Rich thread preview bar** on root messages (participant avatars, unread reply indicator dot, relative last-reply time swapping to `"View thread"` on hover)
- [x] **Full "Later" workflow** synced with Slack (`In Progress` / `Archived` / `Completed` tabs, due-date presets & overdue badges, mark complete / reopen / archive synced via `saved.list` / `saved.add` / `saved.complete` / `saved.delete` with `stars.*` fallback)
- [x] **Reminders** (`"Remind me about this"` in 20m / 1h / 3h / Tomorrow / Next week / Custom from any message menu, `/remind` slash command, and Later → Reminders tab to list, snooze +1h, complete, or delete synced via `reminders.*`)
- [x] **Activity feed filters** (`All` / `Mentions` / `Threads` / `Reactions` / `Apps` / `Invitations` + Unreads toggle + Mark all read)

### 6. Emoji, Reactions & GIFs
- [x] Full standard emoji engine (**1,870+ emojis** via lazy-loaded `@emoji-mart/data`, 8 categories, search, recently used, skin tones `::skin-tone-2..6`)
- [x] Workspace custom emojis rendered in messages, reactions, and picker
- [x] Optimistic emoji reactions on root messages & thread messages (portal-anchored picker)
- [x] **Who-reacted tooltip & modal** (hover/focus reaction pill for portal-anchored reactor summary, click `"View all reactions"` or right-click pill for emoji-tabbed Reactions modal)
- [x] **Customizable 3 one-click hover quick-reactions**
- [x] **Default skin tone preference** persisted in settings (synced live between Preferences → Default skin tone and the Emoji Picker)
- [x] **Jumbomoji** (enlarged `32px` rendering for emoji-only messages up to 23 Unicode, `:shortcode:`, or custom emojis)
- [x] **GIF picker** (Tenor/Giphy search popover with quick categories, `/giphy <query>` shuffle preview card with Send / Shuffle / Cancel, and inline animated GIF playback)
- [x] **Custom emoji management** (upload PNG/JPG/GIF/WebP custom emojis, create aliases, filter/search, and delete workspace emojis with live picker & timeline sync)

### 7. Files, Media & Rich In-App Previews
- [x] Always-visible inline authenticated image previews (bounded LRU `blob:` cache) & document thumbnails in chat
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
- [x] **Multi-file gallery carousel** (Prev/Next overlay arrows, `←` / `→` keyboard navigation, position counter, and clickable thumbnail filmstrip across files in the same message, channel Files tab, or workspace Files view)
- [x] **Image lightbox enhancements** (scroll/pinch zoom, drag pan, 90° rotation, double-click zoom, keyboard shortcuts `+`/`-`/`0`/`R`, and Copy Image to clipboard)
- [x] **File details & actions** (slide-over File Details pane with metadata, comments/threads, share file to another channel, inline rename, and delete own files)
- [x] **PDF viewer enhancements** (lazy-loaded PDF.js canvas viewer with in-PDF full-text search & match snippets, page jump, zoom `50%`–`300%`, and 90° rotation)
- [x] **Voice & Video Clips** (record mic audio, camera, or screen clip from composer with optional live speech-to-text transcript, plus `1x` / `1.5x` / `2x` playback speed & transcript viewer)

### 8. User Profiles, Status & Do Not Disturb (DND)
- [x] Workspace user directory (`DirectoriesView`) & `@mention` user lookup
- [x] DND indicator when messaging paused users (`get_user_dnd`)
- [x] **Interactive User Profile Popover & Drawer** (click any avatar/name → title, pronouns, live local time/timezone, status, email/phone, custom fields, quick DM & Copy member ID)
- [x] **Set & clear custom Status** (rail Status button + dialog with emoji picker, text, suggestions, auto-expiration presets: 30m, 1h, 4h, Today, This week, Custom, and Clear status)
- [x] **Do Not Disturb (DND) controls** (Pause notifications for 30m / 1h / 2h / Until tomorrow + Resume + recurring working-hours notification schedule)
- [x] **Edit own profile** (edit display name, title, pronouns, searchable timezone dropdown, and avatar photo upload via `users.profile.set` & `users.setPhoto`)

### 9. Search & Local Archive
- [x] Instant local SQLite FTS5 accent-insensitive search (>90-day history) merged with live Slack `search.messages`
- [x] Jump-to-message windowing (`get_messages_around`) with highlight flash
- [x] Recent searches & scope tabs
- [x] **Full search modifier autocomplete & filter chips** (`from:@user`, `in:#channel`, `has:file|link|reaction|pin|star`, `is:thread|saved|pinned`, `before:`, `after:`, `on:`, `-exclude` with `Tab` completion + `From`/`In`/`Has`/`Date` filter popovers & removable chips)
- [x] **Unified search across Files, Channels, People & Canvases** + sort by Most relevant / Most recent
- [x] **In-channel Find (`⌘F`)** with match counter, inline yellow highlights, Next/Prev jump (`Enter` / `Shift+Enter`), and 1-click Full search handoff
- [x] **Local archive export** (export channel or DM SQLite history to Markdown / JSON / CSV with optional thread replies & date range saved to `~/Downloads/SlackLite/exports`)

### 10. Notifications, System Tray & OS Integration
- [x] Native OS desktop notifications (macOS Notification Center / Windows Toast / Linux `notify-send`) + 15s background poller
- [x] Global notification modes (`All messages` / `DMs & mentions` / `Off`) and sound toggle
- [x] Cross-platform app manifests & icons (`.icns`, `.ico`, Linux PNGs, `Info.plist`, `site.webmanifest`)
- [x] **Click notification to jump** directly to that workspace, channel, and message (clickable in-app notification toasts + native OS & Web Notification click-to-focus/jump)
- [x] **Custom notification keywords** (`"My Keywords"` alert trigger in any unmuted channel, case- and accent-insensitive whole-word/phrase matching persisted per workspace)
- [x] **System Tray / Menu Bar icon** with live unread dot/count, quick status & DND toggle menu, and minimize-to-tray on window close (persisted in Preferences)
- [x] **Dock / Taskbar unread badge count** (macOS Dock numeric/`•` label, Windows Taskbar overlay icon, Linux launcher count, window title badge, and toggle in Preferences)
- [x] **Launch at login** & start minimized in background (native macOS LaunchAgent, Linux XDG autostart, Windows `HKCU\...\Run` + `--minimized` tray startup)
- [x] **Deep link handler (`slack://`)** to open channels, messages, threads & DMs from external apps (`Info.plist` URL scheme + startup & in-app `slack://` / `https://*.slack.com/archives/…` parser)
- [x] **Auto-updater & signed installers** (`tauri-plugin-updater` in-app signed download, live progress bar, install & automatic restart + signed `.dmg`, `.msi`/`.exe`, `.deb`/`.AppImage` release matrix in `.github/workflows/release.yml`)

### 11. Apps, Interactive Block Kit, Huddles, Canvas, Lists & Workflows
- [x] Static Block Kit rendering (sections, tables, headers, rich text, code blocks, context, dividers, images)
- [x] **Interactive Block Kit actions** (clickable buttons, custom select menus, date/time pickers, checkboxes, and overflow menus dispatched via `blocks.actions`)
- [x] **App Modals & App Home tabs** (interactive Block Kit modal forms opened from actions & submitted via `views.submit`, plus dedicated App Home tab on bot/app DMs via `apps.views.get`)
- [x] **Huddles** (sidebar active Huddle dock with elapsed timer, mic/camera/screen-share controls, live floating emoji reactions, copy room link, and 1-click Slack Huddle room handoff)
- [x] **Slack Canvas** (named custom Canvas tabs + TipTap v3 WYSIWYG block editor, GFM tables, Slack `<lnk>` hyperlink support, interactive task checklists, local persistence, and `canvases.edit` / `conversations.canvases.create` sync)
- [x] **Slack Lists** (channel `Lists` tab with Table & Kanban Board views, TanStack Form + Zod quick-add, status/priority cycling, search & status filters, local persistence, and `slackLists.items.*` sync)
- [x] **Workflow Builder** (discover & trigger channel/global workflow shortcuts, pin custom Slack workflow URLs, and execute via `workflows.featured.list` / `workflows.triggers.execute`)
- [x] **Optional Local / BYOK AI Catch-up** (opt-in thread/channel catch-up summaries via user-configured local Ollama / LM Studio or BYOK OpenAI / Gemini endpoint with offline digest fallback — zero cloud backend)

### 12. Preferences, Accessibility, Shortcuts & Telemetry
- [x] Cozy vs Compact message density & multiple Slack theme presets
- [x] Keyboard shortcuts (`⌘K` quick switcher, `⌘⇧M` monitor, composer formatting) + Shortcuts Help popover (`⌘/`)
- [x] Live Resource Monitor (`⌘⇧M`) with Activity Monitor–accurate macOS `ri_phys_footprint`, CPU, network telemetry, and SQLite vacuum/optimize
- [x] **Power-user keyboard shortcuts**: `Esc` mark channel read, `Shift+Esc` mark all read, `Option+↑/↓` cycle unreads, `⌘⇧D` toggle sidebar, `⌘[`/`⌘]` history, `⌘1..9` switch workspace, `↑` in empty composer to edit last message, `⌘F` in-channel find
- [x] **Theme & display controls**: Auto OS Light/Dark sync, custom Slack sidebar theme hex import, UI zoom (`⌘+`/`⌘-`/`⌘0`), 12h/24h clock format
- [x] **Accessibility**: Reduce motion / pause animated GIFs, high-contrast mode, full ARIA roles & screen-reader announcements
- [x] **Internationalization (i18n)**: UI translations (English, Vietnamese, Japanese) with OS locale auto-detection & live language switcher in Settings
- [x] **Cache & storage controls**: Configurable media cache cap (`100 MB`–`Unlimited`), one-click Clear cache + SQLite vacuum, and per-workspace SQLite breakdown

---

## Implementation Roadmap

Prioritized phases designed to reach daily-driver parity with Official Slack while keeping Slack Lite under **~50 MB RAM**:

| Phase | Status | Priority | Focus Area | Key Deliverables |
| --- | --- | --- | --- | --- |
| **Phase 1** | ✅ **Done** | **P0** | **Realtime WebSocket / RTM Sync** | Persistent Rust WebSocket client, instant message/edit/delete/reaction events, typing indicators, live presence dots, multi-device read sync, SQLite offline outbox queue |
| **Phase 2** | ✅ **Done** | **P0** | **Daily Messaging & Thread Polish** | ✅ Mark as unread + red `"New"` divider, ✅ User Groups (`@subteam`), ✅ Live slash commands, ✅ Scheduled messages & Sent history, ✅ Multi-file attachments + window drag-and-drop, ✅ Optimistic delivery, ✅ Jump to date, ✅ Rich link unfurls, ✅ Edit tooltip & system banners, ✅ Composer Enter behavior, ✅ Quick Polls, ✅ Thread broadcast (`reply_broadcast`), ✅ Follow/Unfollow thread notifications, ✅ Who-reacted tooltip & modal, ✅ `↑` edit-last-message |
| **Phase 3** | ✅ **Done** | **P1** | **User Profiles, Status & DND** | ✅ Per-channel notification overrides, ✅ Interactive User Profile popover/drawer, ✅ Set/Clear custom Status UI, ✅ DND snooze & working-hours schedule, ✅ Edit own profile, ✅ clickable notification deep-jump, ✅ `"My Keywords"` triggers |
| **Phase 4** | ✅ **Done** | **P1** | **Channel & Sidebar Management** | ✅ Create/rename/convert/archive channel, ✅ member list + invite/remove, ✅ Bookmarks CRUD, ✅ drag-and-drop sidebar sections & sort, ✅ Slack Connect (`EXT` badges, external invites), ✅ Split view with inline threads |
| **Phase 5** | ✅ **Done** | **P1** | **Reminders, Later & Power Search** | ✅ Full Reminders (`/remind` + message menu), ✅ synced Later (`In Progress`/`Archived`/`Completed`), ✅ unified search across Files/Channels/People/Canvases, ✅ search modifier autocomplete & filter chips, ✅ in-channel `⌘F`, ✅ local archive export (Markdown/JSON/CSV), ✅ multi-file gallery carousel, image lightbox, file details & PDF.js search |
| **Phase 6** | ✅ **Done** | **P2** | **System Tray, Native OS & Distribution** | ✅ Menu bar / system tray with unread dot/count, quick status/DND menu & minimize-to-tray, ✅ Dock / Taskbar unread badge count, ✅ launch-at-login & start minimized, ✅ `slack://` deep link handler, ✅ auto-updater & signed `.dmg`/`.msi`/`.AppImage`/`.deb` CI release workflow |
| **Phase 7** | ✅ **Done** | **P2** | **Interactive Apps & Block Kit** | ✅ Live slash command execution (`chat.command`), ✅ interactive Block Kit actions (buttons/selects/pickers/checkboxes/overflow), ✅ App Modals & App Home tabs, ✅ custom emoji management, ✅ GIF picker & `/giphy` |
| **Phase 8** | ✅ **Done** | **P3** | **Media, Collaboration & Enterprise** | ✅ Voice & Video Clips, ✅ Huddles, ✅ Slack Canvas (named tabs + TipTap WYSIWYG), ✅ Slack Lists (Table + Kanban Board), ✅ Workflow Builder triggers, ✅ Optional Local / BYOK AI Catch-up, ✅ Power-user keyboard shortcuts, ✅ Multi-view Settings & Theme/Display controls (OS sync, Slack hex import, UI zoom, 12h/24h clock), ✅ Accessibility, ✅ Internationalization (`en` / `vi` / `ja`), ✅ Cache & Storage controls |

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

# Build native desktop installer artifact for your current OS (.dmg / .msi / .deb / .AppImage)
bun run build

# Run Rust tests
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
```

### Multi-platform Release Artifacts (macOS, Windows, Linux)

GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) builds native installers for all 4 targets on every `v*` tag push or manual `workflow_dispatch`:

- **macOS (Apple Silicon `aarch64`)**: `.dmg` + `.app`
- **macOS (Intel `x86_64`)**: `.dmg` + `.app`
- **Windows (`x86_64`)**: `.msi` + NSIS `.exe`
- **Linux (`x86_64`)**: `.deb` + `.AppImage` + `.rpm`

## Workspace layout

```plaintext
slack-lite/
├── apps/desktop/          # Tauri 2 + React 19 + TypeScript + Rust desktop client
├── packages/shared-types/ # Domain-split TypeScript contracts for Tauri IPC
├── docs/                  # Architecture, session import, API, DB, and security specs
├── site/                  # GitHub Pages landing page (https://2tsoftwareapp.github.io/slack-lite/)
└── video/                 # Remotion launch film project
```
