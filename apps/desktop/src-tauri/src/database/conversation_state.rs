use chrono::Utc;

use crate::database::LocalDatabase;
use crate::error::AppResult;

impl LocalDatabase {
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
}
