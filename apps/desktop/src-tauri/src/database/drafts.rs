use chrono::Utc;
use sqlx::Row;

use crate::database::messages::row_to_message;
use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::{DraftItem, Message, MessageFile, WorkspaceFileItem};

impl LocalDatabase {
    pub async fn save_draft(
        &self,
        workspace_id: &str,
        channel_id: &str,
        text: &str,
    ) -> AppResult<()> {
        if text.trim().is_empty() {
            sqlx::query("DELETE FROM drafts WHERE workspace_id = ?1 AND channel_id = ?2")
                .bind(workspace_id)
                .bind(channel_id)
                .execute(&self.pool)
                .await?;
            return Ok(());
        }
        let now = Utc::now().timestamp();
        sqlx::query(
            r#"
            INSERT INTO drafts (workspace_id, channel_id, text, updated_at)
            VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(workspace_id, channel_id) DO UPDATE SET
                text = excluded.text,
                updated_at = excluded.updated_at
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(text)
        .bind(now)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn list_drafts(&self, workspace_id: &str) -> AppResult<Vec<DraftItem>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, text, updated_at
            FROM drafts
            WHERE workspace_id = ?1
            ORDER BY updated_at DESC
            "#,
        )
        .bind(workspace_id)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|r| DraftItem {
                workspace_id: r.get("workspace_id"),
                channel_id: r.get("channel_id"),
                text: r.get("text"),
                updated_at: r.get("updated_at"),
            })
            .collect())
    }

    pub async fn list_threads_overview(
        &self,
        workspace_id: &str,
        limit: i64,
    ) -> AppResult<Vec<Message>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND deleted = 0 AND reply_count > 0
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?2
            "#,
        )
        .bind(workspace_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.iter().map(row_to_message).collect())
    }

    pub async fn list_workspace_files(
        &self,
        workspace_id: &str,
        limit: i64,
    ) -> AppResult<Vec<WorkspaceFileItem>> {
        let rows = sqlx::query(
            r#"
            SELECT channel_id, ts, user_name, created_at, files_json
            FROM messages
            WHERE workspace_id = ?1 AND deleted = 0
              AND files_json IS NOT NULL AND files_json != '[]'
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?2
            "#,
        )
        .bind(workspace_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        let mut items = Vec::new();
        for row in rows {
            let channel_id: String = row.get("channel_id");
            let message_ts: String = row.get("ts");
            let user_name: Option<String> = row.get("user_name");
            let created_at: i64 = row.get("created_at");
            let files: Vec<MessageFile> = row
                .get::<Option<String>, _>("files_json")
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default();
            for file in files {
                items.push(WorkspaceFileItem {
                    channel_id: channel_id.clone(),
                    message_ts: message_ts.clone(),
                    user_name: user_name.clone(),
                    created_at,
                    file,
                });
            }
        }
        Ok(items)
    }

    pub async fn mark_conversation_left(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<()> {
        sqlx::query(
            r#"
            UPDATE conversations
            SET is_member = 0, updated_at = ?3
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

    pub async fn get_conversation_latest_ts(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<Option<String>> {
        let ts: Option<Option<String>> = sqlx::query_scalar(
            "SELECT last_message_ts FROM conversations WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .fetch_optional(&self.pool)
        .await?;
        Ok(ts.flatten().filter(|s| !s.trim().is_empty()))
    }

    pub async fn set_conversation_archived(
        &self,
        workspace_id: &str,
        channel_id: &str,
        archived: bool,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET is_archived = ?3, updated_at = ?4 WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(if archived { 1 } else { 0 })
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn set_conversation_type(
        &self,
        workspace_id: &str,
        channel_id: &str,
        conv_type: &str,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET type = ?3, updated_at = ?4 WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(conv_type)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn rename_conversation_section(
        &self,
        workspace_id: &str,
        old_name: &str,
        new_name: &str,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET section_name = ?3, updated_at = ?4 WHERE workspace_id = ?1 AND section_name = ?2",
        )
        .bind(workspace_id)
        .bind(old_name)
        .bind(new_name)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn clear_conversation_section(
        &self,
        workspace_id: &str,
        section_name: &str,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET section_name = NULL, updated_at = ?3 WHERE workspace_id = ?1 AND section_name = ?2",
        )
        .bind(workspace_id)
        .bind(section_name)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn mark_conversation_unread(
        &self,
        workspace_id: &str,
        channel_id: &str,
    ) -> AppResult<()> {
        sqlx::query(
            "UPDATE conversations SET has_unreads = 1, updated_at = ?3 WHERE workspace_id = ?1 AND id = ?2",
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(Utc::now().timestamp())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn list_sent_messages(
        &self,
        workspace_id: &str,
        user_id: &str,
        limit: i64,
    ) -> AppResult<Vec<Message>> {
        let rows = sqlx::query(
            r#"
            SELECT workspace_id, channel_id, ts, user_id, user_name, avatar_url,
                   text, thread_ts, reply_count, edited_ts, deleted,
                   reactions_json, files_json, attachments_json, created_at
            FROM messages
            WHERE workspace_id = ?1 AND user_id = ?2 AND deleted = 0
            ORDER BY CAST(ts AS REAL) DESC
            LIMIT ?3
            "#,
        )
        .bind(workspace_id)
        .bind(user_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.iter().map(row_to_message).collect())
    }
}
