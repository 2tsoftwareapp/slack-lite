use std::path::{Path, PathBuf};

use crate::error::AppResult;
use crate::models::StorageMetrics;

use super::LocalDatabase;

impl LocalDatabase {
    pub async fn storage_stats(&self) -> AppResult<StorageMetrics> {
        let (workspace_count, conversation_count, cached_message_count) = self.counts().await?;
        let (db_bytes, wal_bytes, shm_bytes) = match &self.db_path {
            Some(path) => (
                file_len_or_zero(path),
                file_len_or_zero(&append_suffix(path, "-wal")),
                file_len_or_zero(&append_suffix(path, "-shm")),
            ),
            None => (0, 0, 0),
        };

        let downloads_bytes = dirs::download_dir()
            .map(|d| dir_size_bytes(&d.join("SlackLite")))
            .unwrap_or(0);

        Ok(StorageMetrics {
            db_bytes,
            wal_bytes,
            shm_bytes,
            downloads_bytes,
            fts_enabled: self.fts_enabled,
            workspace_count,
            conversation_count,
            cached_message_count,
        })
    }

    pub async fn optimize(&self) -> AppResult<StorageMetrics> {
        let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE)")
            .execute(&self.pool)
            .await;
        sqlx::query("VACUUM").execute(&self.pool).await?;
        self.storage_stats().await
    }
}

fn append_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut os = path.as_os_str().to_os_string();
    os.push(suffix);
    PathBuf::from(os)
}

fn file_len_or_zero(path: &Path) -> u64 {
    std::fs::metadata(path).map(|m| m.len()).unwrap_or(0)
}

fn dir_size_bytes(dir: &Path) -> u64 {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return 0;
    };
    let mut total = 0_u64;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            total = total.saturating_add(dir_size_bytes(&path));
        } else if let Ok(meta) = entry.metadata() {
            total = total.saturating_add(meta.len());
        }
    }
    total
}
