mod conversations;
mod messages;
mod workspaces;

use std::path::Path;

use chrono::Utc;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::SqlitePool;

use crate::error::{AppError, AppResult};

const SCHEMA_SQL: &str = include_str!("schema.sql");

#[derive(Clone)]
pub struct LocalDatabase {
    pub(super) pool: SqlitePool,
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
    use crate::models::{Message, Workspace};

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
