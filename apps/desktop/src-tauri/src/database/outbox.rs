use chrono::Utc;
use sqlx::Row;

use crate::database::LocalDatabase;
use crate::error::AppResult;
use crate::models::OutboxItem;

impl LocalDatabase {
    pub async fn enqueue_outbox(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: Option<&str>,
        text: &str,
        last_error: Option<&str>,
    ) -> AppResult<OutboxItem> {
        let queued_at = Utc::now().timestamp_millis();
        let res = sqlx::query(
            r#"
            INSERT INTO outbox (workspace_id, channel_id, thread_ts, text, queued_at, last_error)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6)
            "#,
        )
        .bind(workspace_id)
        .bind(channel_id)
        .bind(thread_ts)
        .bind(text)
        .bind(queued_at)
        .bind(last_error)
        .execute(&self.pool)
        .await?;

        Ok(OutboxItem {
            id: res.last_insert_rowid(),
            workspace_id: workspace_id.to_string(),
            channel_id: channel_id.to_string(),
            thread_ts: thread_ts.map(str::to_string),
            text: text.to_string(),
            queued_at,
            last_error: last_error.map(str::to_string),
        })
    }

    pub async fn list_outbox(&self, workspace_id: &str) -> AppResult<Vec<OutboxItem>> {
        let rows = sqlx::query(
            r#"
            SELECT id, workspace_id, channel_id, thread_ts, text, queued_at, last_error
            FROM outbox
            WHERE workspace_id = ?1
            ORDER BY id ASC
            "#,
        )
        .bind(workspace_id)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|r| OutboxItem {
                id: r.get("id"),
                workspace_id: r.get("workspace_id"),
                channel_id: r.get("channel_id"),
                thread_ts: r.get("thread_ts"),
                text: r.get("text"),
                queued_at: r.get("queued_at"),
                last_error: r.get("last_error"),
            })
            .collect())
    }

    pub async fn remove_outbox(&self, id: i64) -> AppResult<()> {
        sqlx::query("DELETE FROM outbox WHERE id = ?1")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn mark_outbox_error(&self, id: i64, message: &str) -> AppResult<()> {
        sqlx::query("UPDATE outbox SET last_error = ?2 WHERE id = ?1")
            .bind(id)
            .bind(message)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn outbox_persists_fifo_and_cleans_up_with_workspace() {
        let db = LocalDatabase::connect_in_memory().await.unwrap();
        let a = db
            .enqueue_outbox("T1", "C1", None, "first", None)
            .await
            .unwrap();
        let b = db
            .enqueue_outbox("T1", "C1", Some("1700.1"), "second", Some("offline"))
            .await
            .unwrap();

        let items = db.list_outbox("T1").await.unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].id, a.id);
        assert_eq!(items[0].text, "first");
        assert_eq!(items[1].id, b.id);
        assert_eq!(items[1].thread_ts.as_deref(), Some("1700.1"));

        db.mark_outbox_error(a.id, "timeout").await.unwrap();
        let updated = db.list_outbox("T1").await.unwrap();
        assert_eq!(updated[0].last_error.as_deref(), Some("timeout"));

        db.remove_outbox(a.id).await.unwrap();
        assert_eq!(db.list_outbox("T1").await.unwrap().len(), 1);

        db.delete_workspace_data("T1").await.unwrap();
        assert!(db.list_outbox("T1").await.unwrap().is_empty());
    }
}
