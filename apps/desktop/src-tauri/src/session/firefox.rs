use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags};
use zeroize::Zeroizing;

use crate::error::{AppError, AppResult};
use crate::models::{BrowserId, BrowserProfile};
use crate::session::cookies::ExtractedSlackCookies;
use crate::session::expiration::is_expired_unix_secs;
use crate::session::profile::snapshot_cookies_db;

const SLACK_AUTH_COOKIE_NAMES: &[&str] = &["d", "d-s", "b", "x", "lc", "tz"];

pub fn candidate_firefox_data_dirs() -> Vec<PathBuf> {
    let home = match dirs::home_dir() {
        Some(h) => h,
        None => return Vec::new(),
    };

    #[cfg(target_os = "macos")]
    {
        vec![home.join("Library/Application Support/Firefox")]
    }

    #[cfg(target_os = "windows")]
    {
        let roaming = dirs::config_dir().unwrap_or_else(|| home.join("AppData/Roaming"));
        vec![roaming.join("Mozilla/Firefox")]
    }

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        vec![
            home.join(".mozilla/firefox"),
            home.join("snap/firefox/common/.mozilla/firefox"),
            home.join(".var/app/org.mozilla.firefox/.mozilla/firefox"),
        ]
    }
}

pub fn looks_like_firefox_data_dir(path: &Path) -> bool {
    path.join("profiles.ini").is_file() || path.join("Profiles").is_dir()
}

fn parse_profiles_ini(data_dir: &Path) -> Vec<(String, String, bool)> {
    let ini_path = data_dir.join("profiles.ini");
    let Ok(content) = fs::read_to_string(ini_path) else {
        return Vec::new();
    };

    let mut results = Vec::new();
    let mut name: Option<String> = None;
    let mut path: Option<String> = None;
    let mut is_default = false;

    let flush = |results: &mut Vec<(String, String, bool)>,
                 name: &mut Option<String>,
                 path: &mut Option<String>,
                 is_default: &mut bool| {
        if let Some(p) = path.take() {
            let label = name.take().unwrap_or_else(|| p.clone());
            results.push((p, label, *is_default));
        } else {
            *name = None;
        }
        *is_default = false;
    };

    for raw in content.lines() {
        let line = raw.trim();
        if line.starts_with('[') && line.ends_with(']') {
            flush(&mut results, &mut name, &mut path, &mut is_default);
            continue;
        }
        if let Some((k, v)) = line.split_once('=') {
            match k.trim() {
                "Name" => name = Some(v.trim().to_string()),
                "Path" => path = Some(v.trim().to_string()),
                "Default" if v.trim() == "1" => is_default = true,
                _ => {}
            }
        }
    }
    flush(&mut results, &mut name, &mut path, &mut is_default);
    results
}

fn count_firefox_slack_cookies(cookies_sqlite: &Path) -> Option<i64> {
    let (_tmp, snapshot) = snapshot_cookies_db(cookies_sqlite).ok()?;
    let conn = Connection::open_with_flags(
        &snapshot,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .ok()?;
    conn.query_row(
        "SELECT COUNT(*) FROM moz_cookies WHERE host LIKE '%slack.com'",
        [],
        |row| row.get::<_, i64>(0),
    )
    .ok()
}

pub fn list_firefox_profiles(
    data_dir: &Path,
    inspect_cookies: bool,
) -> AppResult<Vec<BrowserProfile>> {
    let mut entries = parse_profiles_ini(data_dir);
    if entries.is_empty() {
        let base = if data_dir.join("Profiles").is_dir() {
            data_dir.join("Profiles")
        } else {
            data_dir.to_path_buf()
        };
        if let Ok(rd) = fs::read_dir(&base) {
            for e in rd.flatten() {
                if e.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                    let dir_name = e.file_name().to_string_lossy().to_string();
                    let rel = if base != data_dir {
                        format!("Profiles/{dir_name}")
                    } else {
                        dir_name.clone()
                    };
                    entries.push((rel, dir_name, false));
                }
            }
        }
    }

    let mut profiles = Vec::new();
    for (rel_dir, display_name, is_last_used) in entries {
        let profile_path = data_dir.join(&rel_dir);
        if !profile_path.is_dir() {
            continue;
        }
        let cookies_path = profile_path.join("cookies.sqlite");
        let has_cookies_db = cookies_path.is_file();
        let slack_cookie_count = if inspect_cookies && has_cookies_db {
            count_firefox_slack_cookies(&cookies_path)
        } else {
            None
        };

        profiles.push(BrowserProfile {
            browser_id: BrowserId::Firefox,
            dir: rel_dir,
            display_name,
            profile_path: profile_path.to_string_lossy().to_string(),
            is_last_used,
            has_cookies_db,
            slack_cookie_count,
        });
    }

    profiles.sort_by(|a, b| {
        b.slack_cookie_count
            .unwrap_or(-1)
            .cmp(&a.slack_cookie_count.unwrap_or(-1))
            .then_with(|| b.is_last_used.cmp(&a.is_last_used))
            .then_with(|| a.display_name.cmp(&b.display_name))
    });

    Ok(profiles)
}

fn host_scope_rank(host: &str) -> u8 {
    match host {
        ".slack.com" => 3,
        "slack.com" => 2,
        "app.slack.com" => 1,
        _ => 0,
    }
}

/// Extracts non-expired Slack auth cookies from Firefox's unencrypted `cookies.sqlite`.
pub fn extract_firefox_slack_cookies(
    cookies_sqlite: &Path,
    profile_dir: &str,
) -> AppResult<ExtractedSlackCookies> {
    let (_tmp, snapshot) = snapshot_cookies_db(cookies_sqlite)?;
    let conn = Connection::open_with_flags(
        &snapshot,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;

    let mut stmt = conn.prepare(
        "SELECT host, name, value, expiry FROM moz_cookies WHERE host LIKE '%slack.com'",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, i64>(3)?,
        ))
    })?;

    let mut best: HashMap<String, (u8, Zeroizing<String>, Option<i64>)> = HashMap::new();
    let mut saw_any = false;
    for row in rows {
        let (host, name, value, expiry) = row?;
        saw_any = true;
        let rank = host_scope_rank(&host);
        if rank == 0 || !SLACK_AUTH_COOKIE_NAMES.contains(&name.as_str()) || value.is_empty() {
            continue;
        }
        let expires_at = if expiry > 0 { Some(expiry) } else { None };
        if is_expired_unix_secs(expires_at) {
            continue;
        }
        let replace = best
            .get(&name)
            .map(|(prev_rank, _, _)| rank > *prev_rank)
            .unwrap_or(true);
        if replace {
            best.insert(name, (rank, Zeroizing::new(value), expires_at));
        }
    }

    if !saw_any {
        return Err(AppError::NoSlackSession(profile_dir.to_string()));
    }

    let (_, d_cookie, cookie_expires_at) = best
        .get("d")
        .cloned()
        .ok_or_else(|| AppError::NoSlackSession(profile_dir.to_string()))?;

    let mut pairs = Vec::with_capacity(best.len());
    for name in SLACK_AUTH_COOKIE_NAMES {
        if let Some((_, val, _)) = best.get(*name) {
            pairs.push(format!("{name}={}", val.as_str()));
        }
    }

    Ok(ExtractedSlackCookies {
        d_cookie,
        cookie_header: Zeroizing::new(pairs.join("; ")),
        cookie_expires_at,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_firefox_slack_d_cookie() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("cookies.sqlite");
        let conn = Connection::open(&db_path).unwrap();
        conn.execute(
            "CREATE TABLE moz_cookies (host TEXT, name TEXT, value TEXT, expiry INTEGER)",
            [],
        )
        .unwrap();
        let future = chrono::Utc::now().timestamp() + 86400;
        conn.execute(
            "INSERT INTO moz_cookies VALUES ('.slack.com', 'd', 'xoxd-test-firefox', ?1)",
            [future],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO moz_cookies VALUES ('.slack.com', 'd-s', '123456', ?1)",
            [future],
        )
        .unwrap();
        drop(conn);

        let extracted = extract_firefox_slack_cookies(&db_path, "default-release").unwrap();
        assert_eq!(extracted.d_cookie.as_str(), "xoxd-test-firefox");
        assert!(extracted.cookie_header.contains("d=xoxd-test-firefox"));
        assert!(extracted.cookie_header.contains("d-s=123456"));
        assert_eq!(extracted.cookie_expires_at, Some(future));
    }
}
