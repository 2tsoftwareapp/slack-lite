use std::collections::HashMap;
use std::path::Path;

use chrono::Utc;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::{Row, SqlitePool};

use crate::error::{AppError, AppResult};
use crate::models::{CachedUser, Conversation, ConversationType, Message, Reaction, Workspace};

const SCHEMA_SQL: &str = include_str!("schema.sql");

#[derive(Clone)]
pub struct LocalDatabase {
    pool: SqlitePool,
}

impl LocalDatabase {
    pub async fn connect(db_path: &Path) -> AppResult<Self> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| AppError::Database(format!("Failed to create db directory: {e}")))?;
        }

        let options = SqliteConnectOptions::new()
            .filename(db_path)
            .create_if_missing(true);

        let pool = SqlitePoolOptions::new()
            .max_connections(4)
            .connect_with(options)
            .await?;

        let db = Self { pool };
        db.init_schema().await?;
        Ok(db)
    }

    pub async fn connect_in_memory() -> AppResult<Self> {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await?;
        let db = Self { pool };
        db.init_schema().await?;
        Ok(db)
    }

    async fn init_schema(&self) -> AppResult<()> {
        sqlx::raw_sql(SCHEMA_SQL).execute(&self.pool).await?;
        Ok(())
    }

    pub async fn upsert_workspaces(&self, workspaces: &[Workspace], active_id: Option<&str>) -> AppResult<()> {
        let now = Utc::now().timestamp();
        let mut tx = self.pool.begin().await?;

        if active_id.is_some() {
            sqlx::query("UPDATE workspaces SET is_active = 0")
                .execute(&mut *tx)
                .await?;
        }

        for ws in workspaces {
            let is_active = match active_id {
                Some(id) => ws.id == id,
                None => ws.is_active,
            };
            sqlx::query(
                r#"
                INSERT INTO workspaces (
                    id, name, domain, url, icon_url, user_id, user_name,
                    is_active, source_browser, source_profile, cookie_expires_at,
                    created_at, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    domain = COALESCE(excluded.domain, workspaces.domain),
                    url = COALESCE(excluded.url, workspaces.url),
                    icon_url = COALESCE(excluded.icon_url, workspaces.icon_url),
                    user_id = COALESCE(excluded.user_id, workspaces.user_id),
                    user_name = COALESCE(excluded.user_name, workspaces.user_name),
                    is_active = excluded.is_active,
                    source_browser = COALESCE(excluded.source_browser, workspaces.source_browser),
                    source_profile = COALESCE(excluded.source_profile, workspaces.source_profile),
                    cookie_expires_at = COALESCE(excluded.cookie_expires_at, workspaces.cookie_expires_at),
                    updated_at = excluded.updated_at
                "#,
            )
            .bind(&ws.id)
            .bind(&ws.name)
            .bind(&ws.domain)
            .bind(&ws.url)
            .bind(&ws.icon_url)
            .bind(&ws.user_id)
            .bind(&ws.user_name)
            .bind(if is_active { 1 } else { 0 })
            .bind(&ws.source_browser)
            .bind(&ws.source_profile)
            .bind(ws.cookie_expires_at)
            .bind(now)
            .execute(&mut *tx)
            .await?;
        }

        tx.commit().await?;
        Ok(())
    }

    pub async fn list_workspaces(&self) -> AppResult<Vec<Workspace>> {
        let rows = sqlx::query(
            r#"
            SELECT id, name, domain, url, icon_url, user_id, user_name,
                   is_active, source_browser, source_profile, cookie_expires_at
            FROM workspaces
            ORDER BY is_active DESC, name COLLATE NOCASE ASC
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|row| Workspace {
                id: row.get("id"),
                name: row.get("name"),
                domain: row.get("domain"),
                url: row.get("url"),
                icon_url: row.get("icon_url"),
                user_id: row.get("user_id"),
                user_name: row.get("user_name"),
                is_active: row.get::<i64, _>("is_active") != 0,
                source_browser: row.get("source_browser"),
                source_profile: row.get("source_profile"),
                cookie_expires_at: row.get("cookie_expires_at"),
            })
            .collect())
    }

    pub async fn get_workspace(&self, workspace_id: &str) -> AppResult<Option<Workspace>> {
        let row = sqlx::query(
            r#"
            SELECT id, name, domain, url, icon_url, user_id, user_name,
                   is_active, source_browser, source_profile, cookie_expires_at
            FROM workspaces WHERE id = ?1
            "#,
        )
        .bind(workspace_id)
        .fetch_optional(&self.pool)
        .await?;

        Ok(row.map(|row| Workspace {
            id: row.get("id"),
            name: row.get("name"),
            domain: row.get("domain"),
            url: row.get("url"),
            icon_url: row.get("icon_url"),
            user_id: row.get("user_id"),
            user_name: row.get("user_name"),
            is_active: row.get::<i64, _>("is_active") != 0,
            source_browser: row.get("source_browser"),
            source_profile: row.get("source_profile"),
            cookie_expires_at: row.get("cookie_expires_at"),
        }))
    }

    pub async fn set_active_workspace(&self, workspace_id: &str) -> AppResult<Workspace> {
        let existing = self
            .get_workspace(workspace_id)
            .await?
            .ok_or_else(|| AppError::WorkspaceNotFound(workspace_id.to_string()))?;

        let mut tx = self.pool.begin().await?;
        sqlx::query("UPDATE workspaces SET is_active = 0")
            .execute(&mut *tx)
            .await?;
        sqlx::query("UPDATE workspaces SET is_active = 1, updated_at = ?2 WHERE id = ?1")
            .bind(workspace_id)
            .bind(Utc::now().timestamp())
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;

        Ok(Workspace {
            is_active: true,
            ..existing
        })
    }

    pub async fn delete_workspace_data(&self, workspace_id: &str) -> AppResult<()> {
        let mut tx = self.pool.begin().await?;
        for table in ["messages", "conversations", "users", "sync_cursors", "drafts"] {
            let sql = format!("DELETE FROM {table} WHERE workspace_id = ?1");
            sqlx::query(&sql)
                .bind(workspace_id)
                .execute(&mut *tx)
                .await?;
        }
        sqlx::query("DELETE FROM workspaces WHERE id = ?1")
            .bind(workspace_id)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(())
    }

    pub async fn upsert_users(&self, users: &[CachedUser]) -> AppResult<()> {
        if users.is_empty() {
            return Ok(());
        }
        let now = Utc::now().timestamp();
        let mut tx = self.pool.begin().await?;
        for user in users {
            sqlx::query(
                r#"
                INSERT INTO users (
                    workspace_id, id, username, display_name, real_name, avatar_url, is_bot, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                ON CONFLICT(workspace_id, id) DO UPDATE SET
                    username = COALESCE(excluded.username, users.username),
                    display_name = COALESCE(excluded.display_name, users.display_name),
                    real_name = COALESCE(excluded.real_name, users.real_name),
                    avatar_url = COALESCE(excluded.avatar_url, users.avatar_url),
                    is_bot = excluded.is_bot,
                    updated_at = excluded.updated_at
                "#,
            )
            .bind(&user.workspace_id)
            .bind(&user.id)
            .bind(&user.username)
            .bind(&user.display_name)
            .bind(&user.real_name)
            .bind(&user.avatar_url)
            .bind(if user.is_bot { 1 } else { 0 })
            .bind(now)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn get_users_map(&self, workspace_id: &str) -> AppResult<HashMap<String, CachedUser>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, id, username, display_name, real_name, avatar_url, is_bot
            FROM users WHERE workspace_id = ?1
            "#,
        )
        .bind(workspace_id)
        .fetch_all(&self.pool)
        .await?;

        let mut map = HashMap::with_capacity(rows.len());
        for row in rows {
            let user = CachedUser {
                workspace_id: row.get("workspace_id"),
                id: row.get("id"),
                username: row.get("username"),
                display_name: row.get("display_name"),
                real_name: row.get("real_name"),
                avatar_url: row.get("avatar_url"),
                is_bot: row.get::<i64, _>("is_bot") != 0,
            };
            map.insert(user.id.clone(), user);
        }
        Ok(map)
    }

    pub async fn upsert_conversations(&self, conversations: &[Conversation]) -> AppResult<()> {
        if conversations.is_empty() {
            return Ok(());
        }
        let now = Utc::now().timestamp();
        let mut tx = self.pool.begin().await?;
        for conv in conversations {
            sqlx::query(
                r#"
                INSERT INTO conversations (
                    id, workspace_id, name, type, topic, purpose,
                    is_archived, is_member, num_members, dm_user_id, last_message_ts, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
                ON CONFLICT(workspace_id, id) DO UPDATE SET
                    name = excluded.name,
                    type = excluded.type,
                    topic = COALESCE(excluded.topic, conversations.topic),
                    purpose = COALESCE(excluded.purpose, conversations.purpose),
                    is_archived = excluded.is_archived,
                    is_member = excluded.is_member,
                    num_members = COALESCE(excluded.num_members, conversations.num_members),
                    dm_user_id = COALESCE(excluded.dm_user_id, conversations.dm_user_id),
                    last_message_ts = COALESCE(excluded.last_message_ts, conversations.last_message_ts),
                    updated_at = excluded.updated_at
                "#,
            )
            .bind(&conv.id)
            .bind(&conv.workspace_id)
            .bind(&conv.name)
            .bind(conv.conversation_type.as_str())
            .bind(&conv.topic)
            .bind(&conv.purpose)
            .bind(if conv.is_archived { 1 } else { 0 })
            .bind(if conv.is_member { 1 } else { 0 })
            .bind(conv.num_members)
            .bind(&conv.dm_user_id)
            .bind(&conv.last_message_ts)
            .bind(now)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn list_conversations(&self, workspace_id: &str) -> AppResult<Vec<Conversation>> {
        let rows = sqlx::query(
            r#"
            SELECT id, workspace_id, name, type, topic, purpose,
                   is_archived, is_member, num_members, dm_user_id, last_message_ts
            FROM conversations
            WHERE workspace_id = ?1 AND is_archived = 0
            ORDER BY
                CASE type
                    WHEN 'public_channel' THEN 0
                    WHEN 'private_channel' THEN 1
                    WHEN 'mpim' THEN 2
                    WHEN 'im' THEN 3
                    ELSE 4
                END,
                name COLLATE NOCASE ASC
            "#,
        )
        .bind(workspace_id)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|row| Conversation {
                id: row.get("id"),
                workspace_id: row.get("workspace_id"),
                name: row.get::<Option<String>, _>("name").unwrap_or_default(),
                conversation_type: ConversationType::from_db(row.get::<&str, _>("type")),
                topic: row.get("topic"),
                purpose: row.get("purpose"),
                is_archived: row.get::<i64, _>("is_archived") != 0,
                is_member: row.get::<i64, _>("is_member") != 0,
                num_members: row.get("num_members"),
                dm_user_id: row.get("dm_user_id"),
                last_message_ts: row.get("last_message_ts"),
            })
            .collect())
    }

    pub async fn upsert_messages(&self, messages: &[Message]) -> AppResult<()> {
        if messages.is_empty() {
            return Ok(());
        }
        let mut tx = self.pool.begin().await?;
        for msg in messages {
            let reactions_json = serde_json::to_string(&msg.reactions).unwrap_or_else(|_| "[]".into());
            sqlx::query(
                r#"
                INSERT INTO messages (
                    workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                    text, thread_ts, reply_count, edited_ts, deleted, reactions_json, created_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
                ON CONFLICT(workspace_id, channel_id, ts) DO UPDATE SET
                    user_id = COALESCE(excluded.user_id, messages.user_id),
                    user_name = COALESCE(excluded.user_name, messages.user_name),
                    avatar_url = COALESCE(excluded.avatar_url, messages.avatar_url),
                    text = excluded.text,
                    thread_ts = COALESCE(excluded.thread_ts, messages.thread_ts),
                    reply_count = excluded.reply_count,
                    edited_ts = COALESCE(excluded.edited_ts, messages.edited_ts),
                    deleted = excluded.deleted,
                    reactions_json = excluded.reactions_json
                "#,
            )
            .bind(&msg.workspace_id)
            .bind(&msg.channel_id)
            .bind(&msg.ts)
            .bind(&msg.user_id)
            .bind(&msg.user_name)
            .bind(&msg.avatar_url)
            .bind(&msg.text)
            .bind(&msg.thread_ts)
            .bind(msg.reply_count)
            .bind(&msg.edited_ts)
            .bind(if msg.deleted { 1 } else { 0 })
            .bind(reactions_json)
            .bind(msg.created_at)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn list_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        limit: i64,
    ) -> AppResult<Vec<Message>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted, reactions_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?3
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        let mut messages: Vec<Message> = rows
            .into_iter()
            .map(|row| {
                let reactions: Vec<Reaction> = row
                    .get::<Option<String>, _>("reactions_json")
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_default();
                Message {
                    workspace_id: row.get("workspace_id"),
                    channel_id: row.get("channel_id"),
                    ts: row.get("ts"),
                    user_id: row.get("user_id"),
                    user_name: row.get("user_name"),
                    avatar_url: row.get("avatar_url"),
                    text: row.get::<Option<String>, _>("text").unwrap_or_default(),
                    thread_ts: row.get("thread_ts"),
                    reply_count: row.get("reply_count"),
                    edited_ts: row.get("edited_ts"),
                    deleted: row.get::<i64, _>("deleted") != 0,
                    reactions,
                    created_at: row.get("created_at"),
                }
            })
            .collect();

        // Chronological order (oldest -> newest) for message list rendering.
        messages.reverse();
        Ok(messages)
    }

    pub async fn mark_message_deleted(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE messages SET deleted = 1 WHERE workspace_id = ?1 AND channel_id = ?2 AND ts = ?3",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(ts)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn search_cached_messages(
        &self,
        workspace_id: &str,
        query: &str,
        limit: i64,
    ) -> AppResult<Vec<Message>> {
        let pattern = format!("%{query}%");
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted, reactions_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND deleted = 0 AND text LIKE ?2
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?3
            "#,
        )
        .bind(workspace_id)
        .bind(pattern)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|row| {
                let reactions: Vec<Reaction> = row
                    .get::<Option<String>, _>("reactions_json")
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_default();
                Message {
                    workspace_id: row.get("workspace_id"),
                    channel_id: row.get("channel_id"),
                    ts: row.get("ts"),
                    user_id: row.get("user_id"),
                    user_name: row.get("user_name"),
                    avatar_url: row.get("avatar_url"),
                    text: row.get::<Option<String>, _>("text").unwrap_or_default(),
                    thread_ts: row.get("thread_ts"),
                    reply_count: row.get("reply_count"),
                    edited_ts: row.get("edited_ts"),
                    deleted: false,
                    reactions,
                    created_at: row.get("created_at"),
                }
            })
            .collect())
    }

    pub async fn set_sync_cursor(
        &self,
        workspace_id: &str,
        resource_id: &str,
        cursor: Option<&str>,
    ) -> AppResult<()> {
        let now = Utc::now().timestamp();
        sqlx::query(
            r#"
            INSERT INTO sync_cursors (workspace_id, resource_id, cursor, updated_at)
            VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(workspace_id, resource_id) DO UPDATE SET
                cursor = excluded.cursor,
                updated_at = excluded.updated_at
            "#,
        )
        .bind(workspace_id)
        .bind(resource_id)
        .bind(cursor)
        .bind(now)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn counts(&self) -> AppResult<(i64, i64, i64)> {
        let ws: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM workspaces")
            .fetch_one(&self.pool)
            .await?;
        let convs: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM conversations")
            .fetch_one(&self.pool)
            .await?;
        let msgs: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM messages WHERE deleted = 0")
            .fetch_one(&self.pool)
            .await?;
        Ok((ws, convs, msgs))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn workspaces_and_messages_roundtrip_and_cleanup() {
        let db = LocalDatabase::connect_in_memory().await.unwrap();
        let ws = Workspace {
            id: "T123".into(),
            name: "Acme".into(),
            domain: Some("acme".into()),
            url: Some("https://acme.slack.com/".into()),
            icon_url: None,
            user_id: Some("U1".into()),
            user_name: Some("alice".into()),
            is_active: true,
            source_browser: Some("chrome".into()),
            source_profile: Some("Default".into()),
            cookie_expires_at: None,
        };
        db.upsert_workspaces(&[ws], Some("T123")).await.unwrap();
        assert_eq!(db.list_workspaces().await.unwrap().len(), 1);

        let msg = Message {
            workspace_id: "T123".into(),
            channel_id: "C1".into(),
            ts: "1700000000.000100".into(),
            user_id: Some("U1".into()),
            user_name: Some("alice".into()),
            avatar_url: None,
            text: "Hello SlackLite".into(),
            thread_ts: None,
            reply_count: 0,
            edited_ts: None,
            deleted: false,
            reactions: vec![],
            created_at: 1700000000,
        };
        db.upsert_messages(&[msg]).await.unwrap();
        let loaded = db.list_messages("T123", "C1", 50).await.unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0].text, "Hello SlackLite");

        db.delete_workspace_data("T123").await.unwrap();
        assert!(db.list_workspaces().await.unwrap().is_empty());
        assert!(db.list_messages("T123", "C1", 50).await.unwrap().is_empty());
    }
}
