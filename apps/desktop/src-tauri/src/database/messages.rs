use sqlx::{sqlite::SqliteRow, Row};

use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::database::search::build_search_text;
use crate::models::{Message, MessageAttachment, MessageFile, Reaction};

pub(super) fn row_to_message(row: &SqliteRow) -> Message {
    let reactions: Vec<Reaction> = row
        .get::<Option<String>, _>("reactions_json")
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let files: Vec<MessageFile> = row
        .get::<Option<String>, _>("files_json")
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let attachments: Vec<MessageAttachment> = row
        .get::<Option<String>, _>("attachments_json")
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
        files,
        attachments,
        created_at: row.get("created_at"),
    }
}

impl LocalDatabase {
    pub async fn upsert_messages(&self, messages: &[Message]) -> AppResult<()> {
        if messages.is_empty() {
            return Ok(());
        }
        let mut tx = self.pool.begin().await?;
        for msg in messages {
            let reactions_json =
                serde_json::to_string(&msg.reactions).unwrap_or_else(|_| "[]".into());
            let files_json = serde_json::to_string(&msg.files).unwrap_or_else(|_| "[]".into());
            let attachments_json =
                serde_json::to_string(&msg.attachments).unwrap_or_else(|_| "[]".into());
            sqlx::query(
                r#"
                INSERT INTO messages (
                    workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                    text, thread_ts, reply_count, edited_ts, deleted,
                    reactions_json, files_json, attachments_json, created_at, search_text
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
                ON CONFLICT(workspace_id, channel_id, ts) DO UPDATE SET
                    user_id = COALESCE(excluded.user_id, messages.user_id),
                    user_name = COALESCE(excluded.user_name, messages.user_name),
                    avatar_url = COALESCE(excluded.avatar_url, messages.avatar_url),
                    text = excluded.text,
                    thread_ts = COALESCE(excluded.thread_ts, messages.thread_ts),
                    reply_count = excluded.reply_count,
                    edited_ts = COALESCE(excluded.edited_ts, messages.edited_ts),
                    deleted = excluded.deleted,
                    reactions_json = excluded.reactions_json,
                    files_json = excluded.files_json,
                    attachments_json = excluded.attachments_json,
                    search_text = excluded.search_text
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
            .bind(files_json)
            .bind(attachments_json)
            .bind(msg.created_at)
            .bind(build_search_text(msg))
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
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts)
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?3
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        let mut messages: Vec<Message> = rows.iter().map(row_to_message).collect();
        messages.reverse();
        Ok(messages)
    }

    /// Loads older archived messages strictly before `before_ts` from local SQLite
    /// (preserves message history beyond Slack's 90-day free-plan retention limit).
    pub async fn list_messages_before(
        &self,
        workspace_id: &str,
        channel_id: &str,
        before_ts: &str,
        limit: i64,
    ) -> AppResult<Vec<Message>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts)
              AND CAST(ts AS REAL) < CAST(?3 AS REAL)
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?4
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(before_ts)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        let mut messages: Vec<Message> = rows.iter().map(row_to_message).collect();
        messages.reverse();
        Ok(messages)
    }

    pub async fn has_messages_before(
        &self,
        workspace_id: &str,
        channel_id: &str,
        before_ts: &str,
    ) -> AppResult<bool> {
        let count: i64 = sqlx::query_scalar(
            r#"
            SELECT COUNT(*) FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts)
              AND CAST(ts AS REAL) < CAST(?3 AS REAL)
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(before_ts)
        .fetch_one(&self.pool)
        .await?;
        Ok(count > 0)
    }

    pub async fn has_messages_after(
        &self,
        workspace_id: &str,
        channel_id: &str,
        after_ts: &str,
    ) -> AppResult<bool> {
        let count: i64 = sqlx::query_scalar(
            r#"
            SELECT COUNT(*) FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts)
              AND CAST(ts AS REAL) > CAST(?3 AS REAL)
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(after_ts)
        .fetch_one(&self.pool)
        .await?;
        Ok(count > 0)
    }

    /// Loads a window of messages centered around `target_ts` for instant jump-to-message
    /// without paging through hundreds of intermediate messages.
    pub async fn list_messages_around(
        &self,
        workspace_id: &str,
        channel_id: &str,
        target_ts: &str,
        before_limit: i64,
        after_limit: i64,
    ) -> AppResult<Vec<Message>> {
        let before_rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts OR ts = ?3)
              AND CAST(ts AS REAL) <= CAST(?3 AS REAL)
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?4
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(target_ts)
        .bind(before_limit)
        .fetch_all(&self.pool)
        .await?;

        let after_rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts)
              AND CAST(ts AS REAL) > CAST(?3 AS REAL)
            ORDER BY CAST(ts AS REAL) ASC
            LIMIT ?4
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(target_ts)
        .bind(after_limit)
        .fetch_all(&self.pool)
        .await?;

        let mut combined: Vec<Message> = before_rows.iter().map(row_to_message).collect();
        combined.reverse();
        combined.extend(after_rows.iter().map(row_to_message));
        Ok(combined)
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

    /// Removes stale or polluted cached root messages within the live `conversations.history`
    /// window (`ts >= oldest_live_ts`) that are not present in Slack's authoritative live page.
    /// Preserves older (>90-day) archived messages (`ts < oldest_live_ts`) and thread replies.
    pub async fn prune_stale_root_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        oldest_live_ts: &str,
        live_ts: &[String],
    ) -> AppResult<()> {
        let rows = sqlx::query(
            r#"
            SELECT ts FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (thread_ts IS NULL OR thread_ts = ts)
              AND CAST(ts AS REAL) >= CAST(?3 AS REAL)
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(oldest_live_ts)
        .fetch_all(&self.pool)
        .await?;

        let live_set: std::collections::HashSet<&str> =
            live_ts.iter().map(String::as_str).collect();
        let stale: Vec<String> = rows
            .into_iter()
            .map(|r| r.get::<String, _>("ts"))
            .filter(|ts| !live_set.contains(ts.as_str()))
            .collect();

        if stale.is_empty() {
            return Ok(());
        }

        let mut tx = self.pool.begin().await?;
        for ts in stale {
            sqlx::query(
                "DELETE FROM messages WHERE workspace_id = ?1 AND channel_id = ?2 AND ts = ?3",
            )
            .bind(workspace_id)
            .bind(channel_id)
            .bind(ts)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn list_thread_messages(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: &str,
    ) -> AppResult<Vec<Message>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (ts = ?3 OR thread_ts = ?3)
            ORDER BY CAST(ts AS REAL) ASC
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(thread_ts)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.iter().map(row_to_message).collect())
    }

    pub async fn update_parent_reply_count(
        &self,
        workspace_id: &str,
        channel_id: &str,
        parent_ts: &str,
        reply_count: i64,
    ) -> AppResult<()> {
        sqlx::query(
            r#"
            UPDATE messages
            SET reply_count = MAX(reply_count, ?4)
            WHERE workspace_id = ?1 AND channel_id = ?2 AND ts = ?3
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(parent_ts)
        .bind(reply_count)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn increment_parent_reply_count(
        &self,
        workspace_id: &str,
        channel_id: &str,
        parent_ts: &str,
    ) -> AppResult<()> {
        sqlx::query(
            r#"
            UPDATE messages
            SET reply_count = reply_count + 1
            WHERE workspace_id = ?1 AND channel_id = ?2 AND ts = ?3
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(parent_ts)
        .execute(&self.pool)
        .await?;
        Ok(())
    }
}
