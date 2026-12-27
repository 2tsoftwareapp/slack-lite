use sqlx::{sqlite::SqliteRow, Row};

use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::{Message, MessageAttachment, MessageFile, Reaction};

/// Converts a SQLite `messages` row into a domain `Message` struct.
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
        latest_reply_ts: None,
        reply_users: vec![],
        edited_ts: row.get("edited_ts"),
        deleted: row.get::<i64, _>("deleted") != 0,
        reactions,
        files,
        attachments,
        block_actions: vec![],
        created_at: row.get("created_at"),
    }
}

impl LocalDatabase {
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
