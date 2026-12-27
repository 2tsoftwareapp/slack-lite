use std::path::{Path, PathBuf};
use std::time::SystemTime;

use sqlx::Row;

use crate::error::AppResult;
use crate::models::{StorageBreakdown, StorageMetrics, WorkspaceStorageBreakdown};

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

    pub async fn storage_breakdown(&self) -> AppResult<StorageBreakdown> {
        let stats = self.storage_stats().await?;
        let rows = sqlx::query(
            r#"
            SELECT
                w.id AS workspace_id,
                w.name AS workspace_name,
                (SELECT COUNT(*) FROM conversations c WHERE c.workspace_id = w.id) AS conv_count,
                (SELECT COUNT(*) FROM messages m WHERE m.workspace_id = w.id) AS msg_count,
                COALESCE(
                    (SELECT SUM(
                        LENGTH(COALESCE(m.text, '')) +
                        LENGTH(COALESCE(m.files_json, '')) +
                        LENGTH(COALESCE(m.attachments_json, '')) +
                        LENGTH(COALESCE(m.blocks_json, '')) + 128
                    ) FROM messages m WHERE m.workspace_id = w.id),
                    0
                ) AS est_bytes
            FROM workspaces w
            ORDER BY est_bytes DESC, w.name ASC
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        let workspaces = rows
            .into_iter()
            .map(|row| WorkspaceStorageBreakdown {
                workspace_id: row.get::<String, _>("workspace_id"),
                workspace_name: row.get::<String, _>("workspace_name"),
                conversation_count: row.get::<i64, _>("conv_count"),
                message_count: row.get::<i64, _>("msg_count"),
                estimated_bytes: row.get::<i64, _>("est_bytes").max(0) as u64,
            })
            .collect();

        Ok(StorageBreakdown {
            db_bytes: stats.db_bytes,
            wal_bytes: stats.wal_bytes,
            downloads_bytes: stats.downloads_bytes,
            workspaces,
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

/// Cleans files in a media cache directory (all files when `clear_all` is true, or oldest-first down to `max_bytes`).
pub fn prune_cache_dir(dir: &Path, clear_all: bool, max_bytes: Option<u64>) -> (u64, u64) {
    let mut files: Vec<(PathBuf, u64, SystemTime)> = Vec::new();
    collect_files(dir, &mut files);
    if files.is_empty() {
        return (0, 0);
    }

    let mut freed = 0_u64;
    let mut deleted = 0_u64;

    if clear_all {
        for (path, size, _) in files {
            if std::fs::remove_file(&path).is_ok() {
                freed = freed.saturating_add(size);
                deleted += 1;
            }
        }
        return (freed, deleted);
    }

    if let Some(cap) = max_bytes {
        let mut total: u64 = files.iter().map(|(_, sz, _)| *sz).sum();
        if total <= cap {
            return (0, 0);
        }
        // Evict oldest files first until total <= cap.
        files.sort_by_key(|(_, _, mtime)| *mtime);
        for (path, size, _) in files {
            if total <= cap {
                break;
            }
            if std::fs::remove_file(&path).is_ok() {
                total = total.saturating_sub(size);
                freed = freed.saturating_add(size);
                deleted += 1;
            }
        }
    }

    (freed, deleted)
}

fn collect_files(dir: &Path, out: &mut Vec<(PathBuf, u64, SystemTime)>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_files(&path, out);
        } else if let Ok(meta) = entry.metadata() {
            let mtime = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            out.push((path, meta.len(), mtime));
        }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prunes_cache_dir_to_cap_or_clears_all() {
        let tmp = std::env::temp_dir().join(format!("slacklite_cache_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp);
        std::fs::create_dir_all(&tmp).unwrap();
        std::fs::write(tmp.join("a.bin"), vec![0u8; 100]).unwrap();
        std::fs::write(tmp.join("b.bin"), vec![0u8; 100]).unwrap();

        let (freed, deleted) = prune_cache_dir(&tmp, false, Some(120));
        assert_eq!(deleted, 1);
        assert_eq!(freed, 100);

        let (freed_all, deleted_all) = prune_cache_dir(&tmp, true, None);
        assert_eq!(deleted_all, 1);
        assert_eq!(freed_all, 100);
        let _ = std::fs::remove_dir_all(&tmp);
    }
}
