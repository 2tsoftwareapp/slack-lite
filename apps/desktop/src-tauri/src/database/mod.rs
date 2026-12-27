mod conversation_state;
mod conversations;
mod drafts;
mod message_threads;
mod message_writes;
mod messages;
mod outbox;
mod search;
mod search_text;
pub mod storage;
mod workspaces;

use std::path::{Path, PathBuf};
use std::time::Duration;

use chrono::Utc;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::SqlitePool;

use crate::error::{AppError, AppResult};

const SCHEMA_SQL: &str = include_str!("schema.sql");

#[derive(Clone)]
pub struct LocalDatabase {
    pub(super) pool: SqlitePool,
    pub(super) db_path: Option<PathBuf>,
    /// True when the FTS5 trigram index is available (falls back to LIKE scans otherwise).
    pub(super) fts_enabled: bool,
}

impl LocalDatabase {
    pub async fn connect(db_path: &Path) -> AppResult<Self> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| AppError::Database(format!("Failed to create db directory: {e}")))?;
        }

        let options = SqliteConnectOptions::new()
            .filename(db_path)
            .create_if_missing(true)
            .pragma("cache_size", "-1024")
            .pragma("mmap_size", "0")
            .pragma("temp_store", "FILE");

        let pool = SqlitePoolOptions::new()
            .max_connections(2)
            .idle_timeout(Duration::from_secs(30))
            .connect_with(options)
            .await?;

        Self::initialize(pool, Some(db_path.to_path_buf())).await
    }

    pub async fn connect_in_memory() -> AppResult<Self> {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await?;
        Self::initialize(pool, None).await
    }

    async fn initialize(pool: SqlitePool, db_path: Option<PathBuf>) -> AppResult<Self> {
        let mut db = Self {
            pool,
            db_path,
            fts_enabled: false,
        };
        db.init_schema().await?;
        db.fts_enabled = db.migrate_search_index().await?;
        Ok(db)
    }

    async fn init_schema(&self) -> AppResult<()> {
        sqlx::raw_sql(SCHEMA_SQL).execute(&self.pool).await?;
        // Lightweight forward migrations for existing local caches.
        for alter in [
            "ALTER TABLE conversations ADD COLUMN sort_order INTEGER",
            "ALTER TABLE conversations ADD COLUMN has_unreads INTEGER NOT NULL DEFAULT 0",
            "ALTER TABLE conversations ADD COLUMN mention_count INTEGER NOT NULL DEFAULT 0",
            "ALTER TABLE conversations ADD COLUMN section_name TEXT",
            "ALTER TABLE conversations ADD COLUMN is_ext_shared INTEGER NOT NULL DEFAULT 0",
            "ALTER TABLE messages ADD COLUMN files_json TEXT",
            "ALTER TABLE messages ADD COLUMN attachments_json TEXT",
            "ALTER TABLE messages ADD COLUMN search_text TEXT",
        ] {
            let _ = sqlx::query(alter).execute(&self.pool).await;
        }
        Ok(())
    }

    pub async fn delete_workspace_data(&self, workspace_id: &str) -> AppResult<()> {
        let mut tx = self.pool.begin().await?;
        for table in [
            "messages",
            "conversations",
            "users",
            "sync_cursors",
            "drafts",
            "outbox",
        ] {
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

    pub async fn get_sync_cursor(
        &self,
        workspace_id: &str,
        resource_id: &str,
    ) -> AppResult<Option<String>> {
        let cursor: Option<Option<String>> = sqlx::query_scalar(
            "SELECT cursor FROM sync_cursors WHERE workspace_id = ?1 AND resource_id = ?2",
        )
        .bind(workspace_id)
        .bind(resource_id)
        .fetch_optional(&self.pool)
        .await?;
        Ok(cursor.flatten().filter(|s| !s.trim().is_empty()))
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
mod tests;
