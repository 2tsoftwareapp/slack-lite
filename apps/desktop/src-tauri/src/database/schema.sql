PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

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
    type TEXT NOT NULL,
    topic TEXT,
    purpose TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0,
    is_member INTEGER NOT NULL DEFAULT 1,
    num_members INTEGER,
    dm_user_id TEXT,
    last_message_ts TEXT,
    sort_order INTEGER,
    has_unreads INTEGER NOT NULL DEFAULT 0,
    mention_count INTEGER NOT NULL DEFAULT 0,
    section_name TEXT,
    is_ext_shared INTEGER NOT NULL DEFAULT 0,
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
    avatar_url TEXT,
    text TEXT,
    thread_ts TEXT,
    reply_count INTEGER NOT NULL DEFAULT 0,
    edited_ts TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    reactions_json TEXT,
    files_json TEXT,
    attachments_json TEXT,
    search_text TEXT,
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
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    thread_ts TEXT,
    text TEXT NOT NULL,
    queued_at INTEGER NOT NULL,
    last_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_outbox_workspace
ON outbox(workspace_id, id);
