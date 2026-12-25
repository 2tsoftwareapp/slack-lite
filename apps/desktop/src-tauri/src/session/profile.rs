use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use rusqlite::{backup::Backup, Connection, OpenFlags};
use serde_json::Value;
use tempfile::TempDir;

use crate::error::{AppError, AppResult};
use crate::models::{BrowserId, BrowserProfile};

pub fn find_cookies_path(profile_dir: &Path) -> Option<PathBuf> {
    for rel in ["Network/Cookies", "Cookies"] {
        let candidate = profile_dir.join(rel);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn read_local_state(data_dir: &Path) -> Value {
    let path = data_dir.join("Local State");
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(Value::Null)
}

/// Safely snapshots a Chromium SQLite Cookies DB into an isolated temporary directory
/// without holding locks against a running browser.
pub fn snapshot_cookies_db(source_cookies: &Path) -> AppResult<(TempDir, PathBuf)> {
    let temp_dir = tempfile::Builder::new()
        .prefix("slacklite-cookies-")
        .tempdir()
        .map_err(|e| AppError::Internal(format!("Failed to create temp directory: {e}")))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(temp_dir.path(), fs::Permissions::from_mode(0o700));
    }

    let dest = temp_dir.path().join("Cookies");

    // Attempt 1: SQLite online backup API (safest when browser is actively writing WAL).
    let backup_ok = (|| -> rusqlite::Result<bool> {
        let src = Connection::open_with_flags(
            source_cookies,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )?;
        let _ = src.busy_timeout(Duration::from_millis(2000));
        let mut dst = Connection::open(&dest)?;
        let backup = Backup::new(&src, &mut dst)?;
        backup.run_to_completion(100, Duration::from_millis(10), None)?;
        Ok(dest.is_file() && fs::metadata(&dest).map(|m| m.len() > 0).unwrap_or(false))
    })()
    .unwrap_or(false);

    if backup_ok {
        return Ok((temp_dir, dest));
    }

    // Attempt 2: Direct file copy + WAL/SHM/journal sidecars.
    fs::copy(source_cookies, &dest)
        .map_err(|e| AppError::Database(format!("Unable to copy browser Cookies DB: {e}")))?;

    for suffix in ["-wal", "-shm", "-journal"] {
        let mut sidecar = source_cookies.as_os_str().to_os_string();
        sidecar.push(suffix);
        let sidecar_path = PathBuf::from(sidecar);
        if sidecar_path.is_file() {
            let mut dest_sidecar = dest.as_os_str().to_os_string();
            dest_sidecar.push(suffix);
            let _ = fs::copy(&sidecar_path, PathBuf::from(dest_sidecar));
        }
    }

    Ok((temp_dir, dest))
}

pub fn count_slack_cookie_rows(cookies_path: &Path) -> Option<i64> {
    let (_tmp, snapshot) = snapshot_cookies_db(cookies_path).ok()?;
    let conn = Connection::open_with_flags(
        &snapshot,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .ok()?;
    conn.query_row(
        "SELECT COUNT(*) FROM cookies WHERE host_key LIKE '%slack.com'",
        [],
        |row| row.get::<_, i64>(0),
    )
    .ok()
}

pub fn list_chromium_profiles(
    browser_id: BrowserId,
    data_dir: &Path,
    inspect_cookies: bool,
) -> AppResult<Vec<BrowserProfile>> {
    let local_state = read_local_state(data_dir);
    let last_used = local_state
        .pointer("/profile/last_used")
        .and_then(Value::as_str)
        .map(str::to_string);

    let mut info_names: HashMap<String, String> = HashMap::new();
    let mut dirs_set: HashSet<String> = HashSet::new();

    if let Some(cache) = local_state
        .pointer("/profile/info_cache")
        .and_then(Value::as_object)
    {
        for (dir_name, meta) in cache {
            dirs_set.insert(dir_name.clone());
            if let Some(name) = meta.get("name").and_then(Value::as_str) {
                if !name.trim().is_empty() {
                    info_names.insert(dir_name.clone(), name.to_string());
                }
            }
        }
    }

    if let Ok(entries) = fs::read_dir(data_dir) {
        for entry in entries.flatten() {
            if !entry.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_string();
            if name == "Default" || name.starts_with("Profile ") {
                dirs_set.insert(name);
            }
        }
    }

    let mut profiles = Vec::new();
    for dir in dirs_set {
        if dir == "System Profile" || dir == "Guest Profile" {
            continue;
        }
        let profile_path = data_dir.join(&dir);
        if !profile_path.is_dir() {
            continue;
        }
        let cookies_path = find_cookies_path(&profile_path);
        let slack_cookie_count = if inspect_cookies {
            cookies_path.as_deref().and_then(count_slack_cookie_rows)
        } else {
            None
        };

        let display_name = info_names
            .get(&dir)
            .cloned()
            .unwrap_or_else(|| dir.clone());

        profiles.push(BrowserProfile {
            browser_id,
            is_last_used: last_used.as_deref() == Some(dir.as_str()),
            has_cookies_db: cookies_path.is_some(),
            slack_cookie_count,
            display_name,
            profile_path: profile_path.to_string_lossy().to_string(),
            dir,
        });
    }

    profiles.sort_by(|a, b| {
        let a_rows = a.slack_cookie_count.unwrap_or(-1);
        let b_rows = b.slack_cookie_count.unwrap_or(-1);
        b_rows
            .cmp(&a_rows)
            .then_with(|| b.is_last_used.cmp(&a.is_last_used))
            .then_with(|| (a.dir != "Default").cmp(&(b.dir != "Default")))
            .then_with(|| a.dir.cmp(&b.dir))
    });

    Ok(profiles)
}
