use std::collections::HashMap;

use chrono::Utc;
use sqlx::Row;

use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::{CachedUser, Conversation, ConversationType};

impl LocalDatabase {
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

    pub async fn get_users_map(
        &self,
        workspace_id: &str,
    ) -> AppResult<HashMap<String, CachedUser>> {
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
                    is_archived, is_member, num_members, dm_user_id,
                    last_message_ts, sort_order, has_unreads, mention_count,
                    section_name, is_ext_shared, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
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
                    sort_order = excluded.sort_order,
                    has_unreads = excluded.has_unreads,
                    mention_count = excluded.mention_count,
                    section_name = excluded.section_name,
                    is_ext_shared = excluded.is_ext_shared,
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
            .bind(conv.sort_order)
            .bind(if conv.has_unreads { 1 } else { 0 })
            .bind(conv.mention_count)
            .bind(&conv.section_name)
            .bind(if conv.is_ext_shared { 1 } else { 0 })
            .bind(now)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    /// Upserts live conversations from Slack and marks previously cached conversations
    /// no longer in the live membership list as `is_member = 0`.
    pub async fn sync_conversations(
        &self,
        workspace_id: &str,
        conversations: &[Conversation],
    ) -> AppResult<()> {
        let now = Utc::now().timestamp();
        let mut tx = self.pool.begin().await?;
        sqlx::query(
            "UPDATE conversations SET is_member = 0, updated_at = ?2 WHERE workspace_id = ?1",
        )
        .bind(workspace_id)
        .bind(now)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        self.upsert_conversations(conversations).await
    }

    pub async fn has_unread_conversation(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<bool> {
        let row: Option<(i64, i64)> = sqlx::query_as(
            "SELECT has_unreads, mention_count FROM conversations WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .fetch_optional(&self.pool)
        .await?;
        Ok(row.map(|(u, m)| u != 0 || m > 0).unwrap_or(false))
    }

    pub async fn mark_conversation_read(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<()> {
        sqlx::query(
            r#"
            UPDATE conversations
            SET has_unreads = 0, mention_count = 0, updated_at = ?3
            WHERE workspace_id = ?1 AND id = ?2
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn update_conversation_topic(
        &self,
        workspace_id: &str,
        channel_id: &str,
        topic: Option<&str>,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET topic = ?3, updated_at = ?4 WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(topic)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn update_conversation_purpose(
        &self,
        workspace_id: &str,
        channel_id: &str,
        purpose: Option<&str>,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET purpose = ?3, updated_at = ?4 WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(purpose)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn set_conversation_section(
        &self,
        workspace_id: &str,
        channel_id: &str,
        section_name: Option<&str>,
    ) -> AppResult<()> {
        sqlx::query(
            r#"
            UPDATE conversations
            SET section_name = ?3, updated_at = ?4
            WHERE workspace_id = ?1 AND id = ?2
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(section_name)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn touch_conversation_latest_ts(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
    ) -> AppResult<()> {
        sqlx::query(
            r#"
            UPDATE conversations
            SET last_message_ts = CASE
                    WHEN last_message_ts IS NULL OR CAST(?3 AS REAL) > CAST(last_message_ts AS REAL)
                    THEN ?3
                    ELSE last_message_ts
                END,
                updated_at = ?4
            WHERE workspace_id = ?1 AND id = ?2
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(ts)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    /// Returns conversations ordered like real Slack:
    /// - Channels: Slack section `sort_order` first (when present), then A-Z (public & private together)
    /// - DMs & group DMs: most recent message timestamp (`last_message_ts`) descending, then `sort_order`, then A-Z
    pub async fn list_conversations(&self, workspace_id: &str) -> AppResult<Vec<Conversation>> {
        let rows = sqlx::query(
            r#"
            SELECT c.id, c.workspace_id, c.name, c.type, c.topic, c.purpose,
                   c.is_archived, c.is_member, c.num_members, c.dm_user_id,
                   c.last_message_ts, c.sort_order, c.has_unreads, c.mention_count,
                   c.section_name, c.is_ext_shared, u.avatar_url,
                   CASE
                       WHEN c.dm_user_id = 'USLACKBOT' THEN 1
                       ELSE COALESCE(u.is_bot, 0)
                   END AS is_bot
            FROM conversations c
            LEFT JOIN users u
              ON u.workspace_id = c.workspace_id AND u.id = c.dm_user_id
            WHERE c.workspace_id = ?1 AND c.is_archived = 0 AND c.is_member = 1
            ORDER BY
                CASE
                    WHEN c.type IN ('public_channel', 'private_channel') THEN 0
                    ELSE 1
                END,
                CASE
                    WHEN c.type IN ('im', 'mpim') THEN -CAST(COALESCE(c.last_message_ts, '0') AS REAL)
                    ELSE 0
                END ASC,
                CASE WHEN c.sort_order IS NULL THEN 1 ELSE 0 END ASC,
                COALESCE(c.sort_order, 0) ASC,
                c.name COLLATE NOCASE ASC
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
                avatar_url: row.get("avatar_url"),
                is_bot: row.get::<i64, _>("is_bot") != 0,
                last_message_ts: row.get("last_message_ts"),
                sort_order: row.get("sort_order"),
                has_unreads: row.get::<i64, _>("has_unreads") != 0,
                mention_count: row.get("mention_count"),
                section_name: row.get("section_name"),
                is_ext_shared: row.get::<i64, _>("is_ext_shared") != 0,
            })
            .collect())
    }
}
