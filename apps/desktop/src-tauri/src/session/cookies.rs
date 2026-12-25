use std::collections::HashMap;
use std::path::Path;

use rusqlite::{Connection, OpenFlags};
use zeroize::Zeroizing;

use crate::error::{AppError, AppResult};
use crate::models::BrowserId;
use crate::session::crypto::BrowserCookieKey;
use crate::session::expiration::{is_expired_unix_secs, webkit_micros_to_unix_secs};
use crate::session::profile::snapshot_cookies_db;
use crate::session::storage::CredentialStore;

/// Only decrypt Slack session/auth cookies — skip analytics/marketing cookies (`_ga`, etc.).
const SLACK_AUTH_COOKIE_NAMES: &[&str] = &["d", "d-s", "b", "x", "lc", "tz"];

struct ExtractedCookie {
    name: String,
    host_key: String,
    value: Zeroizing<String>,
    expires_at: Option<i64>,
}

pub struct ExtractedSlackCookies {
    pub d_cookie: Zeroizing<String>,
    pub cookie_header: Zeroizing<String>,
    pub cookie_expires_at: Option<i64>,
}

/// Safely snapshots a Chromium `Cookies` SQLite DB, resolves the browser decryption key ONCE,
/// and decrypts only non-expired Slack auth cookies scoped to `.slack.com`, `slack.com`, or `app.slack.com`.
pub fn extract_slack_cookies_native(
    browser_id: BrowserId,
    data_dir: &Path,
    cookies_path: &Path,
    profile_dir: &str,
    cred_store: &CredentialStore,
) -> AppResult<ExtractedSlackCookies> {
    let (_temp_dir, snapshot) = snapshot_cookies_db(cookies_path)?;
    let conn = Connection::open_with_flags(
        &snapshot,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;

    let db_meta_version: i64 = conn
        .query_row(
            "SELECT CAST(value AS INTEGER) FROM meta WHERE key = 'version'",
            [],
            |row| row.get(0),
        )
        .unwrap_or(20);

    let mut stmt = conn.prepare(
        r#"
        SELECT host_key, name, value, encrypted_value, expires_utc
        FROM cookies
        WHERE host_key LIKE '%slack.com'
        "#,
    )?;

    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, Vec<u8>>(3)?,
            row.get::<_, i64>(4)?,
        ))
    })?;

    let mut pending = Vec::new();
    let mut saw_any_row = false;
    for row in rows {
        let (host_key, name, plain_value, encrypted_value, expires_utc) = row?;
        saw_any_row = true;
        if host_scope_rank(&host_key) == 0 {
            continue;
        }
        if !SLACK_AUTH_COOKIE_NAMES.contains(&name.as_str()) {
            continue;
        }
        let expires_at = webkit_micros_to_unix_secs(expires_utc);
        if is_expired_unix_secs(expires_at) {
            continue;
        }
        pending.push((host_key, name, plain_value, encrypted_value, expires_at));
    }

    if !saw_any_row {
        return Err(AppError::NoSlackSession(profile_dir.to_string()));
    }

    let needs_decrypt = pending
        .iter()
        .any(|(_, _, plain, enc, _)| plain.is_empty() && !enc.is_empty());

    let browser_key = if needs_decrypt {
        Some(BrowserCookieKey::resolve(browser_id, data_dir, cred_store)?)
    } else {
        None
    };

    let mut cookies: Vec<ExtractedCookie> = Vec::new();
    let mut last_decrypt_err: Option<AppError> = None;

    for (host_key, name, plain_value, encrypted_value, expires_at) in pending {
        let value = if !plain_value.is_empty() {
            Zeroizing::new(plain_value)
        } else if !encrypted_value.is_empty() {
            let Some(ref key) = browser_key else {
                continue;
            };
            match key.decrypt(&encrypted_value, db_meta_version) {
                Ok(v) => v,
                Err(AppError::AppBoundEncryption) => return Err(AppError::AppBoundEncryption),
                Err(err) => {
                    last_decrypt_err = Some(err);
                    continue;
                }
            }
        } else {
            continue;
        };

        cookies.push(ExtractedCookie {
            name,
            host_key,
            value,
            expires_at,
        });
    }

    let mut by_name: HashMap<String, ExtractedCookie> = HashMap::new();
    for cookie in cookies {
        let rank = host_scope_rank(&cookie.host_key);
        let replace = by_name
            .get(&cookie.name)
            .map(|existing| rank > host_scope_rank(&existing.host_key))
            .unwrap_or(true);
        if replace {
            by_name.insert(cookie.name.clone(), cookie);
        }
    }

    let Some(d_entry) = by_name.get("d") else {
        if let Some(err) = last_decrypt_err {
            return Err(err);
        }
        return Err(AppError::NoSlackSession(profile_dir.to_string()));
    };

    let d_cookie = Zeroizing::new(d_entry.value.as_str().to_string());
    let cookie_expires_at = d_entry.expires_at;
    let cookie_header = Zeroizing::new(
        by_name
            .values()
            .map(|entry| format!("{}={}", entry.name, entry.value.as_str()))
            .collect::<Vec<_>>()
            .join("; "),
    );

    Ok(ExtractedSlackCookies {
        d_cookie,
        cookie_header,
        cookie_expires_at,
    })
}

fn host_scope_rank(host_key: &str) -> u8 {
    match host_key.to_ascii_lowercase().as_str() {
        ".slack.com" => 3,
        "slack.com" => 2,
        "app.slack.com" => 1,
        _ => 0,
    }
}

pub fn merge_cookie_headers(base_header: &str, updates: &[(String, String)]) -> String {
    let mut map: HashMap<String, String> = HashMap::new();
    for pair in base_header.split(';') {
        if let Some((name, val)) = pair.trim().split_once('=') {
            let k = name.trim();
            if !k.is_empty() {
                map.insert(k.to_string(), val.trim().to_string());
            }
        }
    }
    for (name, val) in updates {
        map.insert(name.clone(), val.clone());
    }
    map.into_iter()
        .map(|(k, v)| format!("{k}={v}"))
        .collect::<Vec<_>>()
        .join("; ")
}
