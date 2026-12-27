pub(super) use crate::database::message_threads::row_to_message;
use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::Message;

impl LocalDatabase {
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

    /// Reads the full local SQLite archive for a channel/DM in chronological order for export.
    pub async fn list_messages_for_export(
        &self,
        workspace_id: &str,
        channel_id: &str,
        include_threads: bool,
        after_sec: Option<i64>,
        before_sec: Option<i64>,
    ) -> AppResult<Vec<Message>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND deleted = 0
              AND (?3 = 1 OR thread_ts IS NULL OR thread_ts = ts)
              AND (?4 IS NULL OR created_at >= ?4)
              AND (?5 IS NULL OR created_at <= ?5)
            ORDER BY CAST(ts AS REAL) ASC
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(if include_threads { 1_i64 } else { 0_i64 })
        .bind(after_sec)
        .bind(before_sec)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.iter().map(row_to_message).collect())
    }
}
