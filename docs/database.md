# Local SQLite Database Schema

SlackLite stores non-sensitive cached workspace metadata, channels, messages, sync cursors, and drafts in a local SQLite database inside the platform app-data directory (`<app_data_dir>/slacklite.db`) using WAL mode and `sqlx`.

**Security boundary:** Credentials (`d` cookies, `xoxc-` tokens) are **never** stored in SQLite.

## Tables

```sql
CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    domain TEXT,
    url TEXT,
    icon_url TEXT,
    user_id TEXT,
    user_name TEXT,
    is_active INTEGER NOT NULL DEFAULT 0,
    source_browser TEXT,
    source_profile TEXT,
    cookie_expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
    id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    name TEXT,
    type TEXT NOT NULL, -- public_channel | private_channel | im | mpim
    topic TEXT,
    purpose TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0,
    is_member INTEGER NOT NULL DEFAULT 1,
    num_members INTEGER,
    dm_user_id TEXT,
    last_message_ts TEXT,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_workspace
ON conversations(workspace_id, type, name);

CREATE TABLE IF NOT EXISTS users (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    username TEXT,
    display_name TEXT,
    real_name TEXT,
    avatar_url TEXT,
    is_bot INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS messages (
    workspace_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    ts TEXT NOT NULL,
    user_id TEXT,
    user_name TEXT,
    text TEXT,
    thread_ts TEXT,
    reply_count INTEGER NOT NULL DEFAULT 0,
    edited_ts TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    reactions_json TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, channel_id, ts)
);

CREATE INDEX IF NOT EXISTS idx_messages_channel
ON messages(workspace_id, channel_id, ts);

CREATE TABLE IF NOT EXISTS sync_cursors (
    workspace_id TEXT NOT NULL,
    resource_id TEXT NOT NULL,
    cursor TEXT,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, resource_id)
);

CREATE TABLE IF NOT EXISTS drafts (
    workspace_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    text TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, channel_id)
);

CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    thread_ts TEXT,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
);

-- Accent-insensitive FTS5 virtual table synced with `messages`
CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
    workspace_id UNINDEXED,
    channel_id UNINDEXED,
    ts UNINDEXED,
    user_name,
    text,
    tokenize = 'unicode61 remove_diacritics 2'
);
```

## Notes

- `users` table is included alongside the core tables so DM names (`im` channels) and message author display names resolve offline without repeated `users.info` calls.
- `messages_fts` powers instant, accent-insensitive offline search across >90-day local message history (even on Slack Free plans).
- `outbox` persists offline messages and thread replies durably across app restarts and flushes them in FIFO order on reconnect.
- SQLite runs with `PRAGMA journal_mode = WAL;`, `PRAGMA foreign_keys = ON;`, and `PRAGMA busy_timeout = 5000;`.
- Settings → **System & Diagnostics** exposes per-workspace SQLite breakdown and one-click `VACUUM` / `ANALYZE` (`optimize_local_db`).
- Disconnecting a workspace deletes all rows matching `workspace_id` inside a single transaction.
