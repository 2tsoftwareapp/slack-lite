use sqlx::Row;

pub(super) use crate::database::message_threads::row_to_message;
use crate::database::search::build_search_text;
use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::Message;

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

    /// Updates only text/edited_ts on an existing message row so Slack's minimal `chat.update`
    /// payload never wipes stored files, attachments, reactions, or reply counts.
    pub async fn update_message_text(
        &self,
        workspace_id: &str,
        channel_id: &str,
        ts: &str,
        text: &str,
        edited_ts: Option<&str>,
    ) -> AppResult<Option<Message>> {
        let existing = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND channel_id = ?2 AND ts = ?3
            LIMIT 1
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(ts)
        .fetch_optional(&self.pool)
        .await?;

        let Some(row) = existing else {
            return Ok(None);
        };
        let mut msg = row_to_message(&row);
        msg.text = text.to_string();
        msg.edited_ts = edited_ts.map(str::to_string).or(msg.edited_ts);
        let search_text = build_search_text(&msg);

        sqlx::query(
            r#"
            UPDATE messages
            SET text = ?1, edited_ts = ?2, search_text = ?3
            WHERE workspace_id = ?4 AND channel_id = ?5 AND ts = ?6
            "#,
        )
        .bind(&msg.text)
        .bind(&msg.edited_ts)
        .bind(&search_text)
        .bind(workspace_id)
        .bind(channel_id)
        .bind(ts)
        .execute(&self.pool)
        .await?;

        Ok(Some(msg))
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
}
