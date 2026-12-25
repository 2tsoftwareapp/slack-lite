use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use regex::Regex;
use reqwest::header::{HeaderMap, HeaderValue, COOKIE, SET_COOKIE, USER_AGENT};
use rusqlite::{Connection, OpenFlags};
use tracing::info;
use url::Url;
use zeroize::Zeroizing;

use crate::database::LocalDatabase;
use crate::error::{AppError, AppResult};
use crate::models::{BrowserId, ImportSessionResult, Workspace};
use crate::session::browser::resolve_browser_data_dir;
use crate::session::crypto::decrypt_chromium_cookie;
use crate::session::expiration::{is_expired_unix_secs, webkit_micros_to_unix_secs};
use crate::session::profile::{find_cookies_path, snapshot_cookies_db};
use crate::session::storage::CredentialStore;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

const SYSTEM_SUBDOMAINS: &[&str] = &[
    "app",
    "api",
    "a",
    "b",
    "c",
    "downloads",
    "edgeapi",
    "files",
    "get",
    "help",
    "my",
    "slack",
    "slack-edge",
    "status",
    "www",
];

struct ExtractedCookie {
    name: String,
    host_key: String,
    value: Zeroizing<String>,
    expires_at: Option<i64>,
}

#[derive(Default)]
struct DiscoveryHints {
    tokens: Vec<String>,
    team_ids: Vec<String>,
    domains: Vec<String>,
    refreshed_cookies: Vec<(String, String)>,
}

impl DiscoveryHints {
    fn extend(&mut self, other: DiscoveryHints) {
        let mut seen_tokens: HashSet<String> = self.tokens.iter().cloned().collect();
        for tok in other.tokens {
            if seen_tokens.insert(tok.clone()) {
                self.tokens.push(tok);
            }
        }
        let mut seen_teams: HashSet<String> = self.team_ids.iter().cloned().collect();
        for tid in other.team_ids {
            if seen_teams.insert(tid.clone()) {
                self.team_ids.push(tid);
            }
        }
        let mut seen_domains: HashSet<String> = self.domains.iter().cloned().collect();
        for dom in other.domains {
            if seen_domains.insert(dom.clone()) {
                self.domains.push(dom);
            }
        }
        self.refreshed_cookies.extend(other.refreshed_cookies);
    }
}

/// Imports a Slack session from a user-authorized Chromium profile.
/// Enforces explicit consent, snapshots the Cookies DB safely, decrypts cookies natively,
/// scans the profile's LevelDB Local Storage + Slack web discovery endpoints to find ALL
/// signed-in workspaces, validates each via `auth.test`, and stores credentials in OS Keychain.
pub async fn import_from_browser_profile(
    browser_id: BrowserId,
    profile_dir: &str,
    consent_granted: bool,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
) -> AppResult<ImportSessionResult> {
    if !consent_granted {
        return Err(AppError::ConsentRequired);
    }

    let data_dir = resolve_browser_data_dir(browser_id)?;
    let profile_path = data_dir.join(profile_dir);
    if !profile_path.is_dir() {
        return Err(AppError::ProfileNotFound(profile_dir.to_string()));
    }

    let cookies_path = find_cookies_path(&profile_path)
        .ok_or_else(|| AppError::NoSlackSession(profile_dir.to_string()))?;

    let (d_cookie, cookie_header, cookie_expires_at) =
        extract_slack_cookies_native(browser_id, &data_dir, &cookies_path, profile_dir)?;

    // Also inspect Chromium's Local Storage (localConfig_v2) for all signed-in workspaces.
    let profile_hints = scan_chromium_local_storage(&profile_path);

    import_from_d_cookie_with_hints(
        &d_cookie,
        &cookie_header,
        cookie_expires_at,
        Some(browser_id.as_str().to_string()),
        Some(profile_dir.to_string()),
        "native_decrypt",
        profile_hints,
        cred_store,
        db,
    )
    .await
}

/// Bootstraps and validates all workspaces reachable from a decrypted `d` cookie.
#[allow(clippy::too_many_arguments)]
pub async fn import_from_d_cookie(
    d_cookie: &str,
    cookie_header: &str,
    cookie_expires_at: Option<i64>,
    source_browser: Option<String>,
    source_profile: Option<String>,
    import_method: &str,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
) -> AppResult<ImportSessionResult> {
    import_from_d_cookie_with_hints(
        d_cookie,
        cookie_header,
        cookie_expires_at,
        source_browser,
        source_profile,
        import_method,
        DiscoveryHints::default(),
        cred_store,
        db,
    )
    .await
}

#[allow(clippy::too_many_arguments)]
async fn import_from_d_cookie_with_hints(
    d_cookie: &str,
    cookie_header: &str,
    cookie_expires_at: Option<i64>,
    source_browser: Option<String>,
    source_profile: Option<String>,
    import_method: &str,
    initial_hints: DiscoveryHints,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
) -> AppResult<ImportSessionResult> {
    let effective_cookie_header = if cookie_header.trim().is_empty() {
        format!("d={d_cookie}")
    } else {
        cookie_header.to_string()
    };

    let mut hints = initial_hints;
    let web_hints = discover_from_slack_web(&effective_cookie_header).await?;
    hints.extend(web_hints);

    let merged_cookie_header =
        merge_cookie_headers(&effective_cookie_header, &hints.refreshed_cookies);
    let minimal_d_header = format!("d={d_cookie}");
    let mut cookie_candidates = vec![merged_cookie_header];
    if !cookie_candidates.contains(&effective_cookie_header) {
        cookie_candidates.push(effective_cookie_header.clone());
    }
    if !cookie_candidates.contains(&minimal_d_header) {
        cookie_candidates.push(minimal_d_header);
    }

    let mut validated_workspaces: Vec<Workspace> = Vec::new();
    let mut token_map: HashMap<String, String> = HashMap::new();
    let mut cookie_map: HashMap<String, String> = HashMap::new();
    let mut seen_ids: HashSet<String> = HashSet::new();
    let mut seen_domains: HashSet<String> = HashSet::new();
    let mut seen_tokens: HashSet<String> = HashSet::new();
    let mut working_cookie_header = effective_cookie_header.clone();
    let mut saw_dbsc_error = false;

    // Pass 1: Validate every xoxc- token already discovered from LevelDB + boot endpoints.
    for token in &hints.tokens {
        if !seen_tokens.insert(token.clone()) {
            continue;
        }
        match try_validate_token(
            token,
            &cookie_candidates,
            cookie_expires_at,
            source_browser.as_deref(),
            source_profile.as_deref(),
        )
        .await
        {
            Ok((ws, used_cookie)) => {
                working_cookie_header = used_cookie.clone();
                if seen_ids.insert(ws.id.clone()) {
                    if let Some(d) = ws.domain.as_deref() {
                        seen_domains.insert(d.to_ascii_lowercase());
                    }
                    token_map.insert(ws.id.clone(), token.clone());
                    cookie_map.insert(ws.id.clone(), used_cookie);
                    validated_workspaces.push(ws);
                }
            }
            Err(AppError::DbscCookieInvalid) => saw_dbsc_error = true,
            Err(AppError::SessionExpired(_)) => continue,
            Err(err) => return Err(err),
        }
    }

    // Pass 2: Hydrate any discovered team IDs not yet validated by fetching their boot page.
    let probe_cookie = working_cookie_header.clone();
    let active_candidates = if working_cookie_header != cookie_candidates[0] {
        let mut reordered = vec![working_cookie_header.clone()];
        for c in &cookie_candidates {
            if c != &working_cookie_header {
                reordered.push(c.clone());
            }
        }
        reordered
    } else {
        cookie_candidates.clone()
    };

    for team_id in &hints.team_ids {
        if seen_ids.contains(team_id) {
            continue;
        }
        let url = format!("https://app.slack.com/client/{team_id}");
        let extra = fetch_hints_from_url(&probe_cookie, &url).await;
        for token in extra.tokens {
            if !seen_tokens.insert(token.clone()) {
                continue;
            }
            if let Ok((ws, used_cookie)) = try_validate_token(
                &token,
                &active_candidates,
                cookie_expires_at,
                source_browser.as_deref(),
                source_profile.as_deref(),
            )
            .await
            {
                if seen_ids.insert(ws.id.clone()) {
                    if let Some(d) = ws.domain.as_deref() {
                        seen_domains.insert(d.to_ascii_lowercase());
                    }
                    token_map.insert(ws.id.clone(), token);
                    cookie_map.insert(ws.id.clone(), used_cookie);
                    validated_workspaces.push(ws);
                }
            }
        }
    }

    // Pass 3: Hydrate any discovered workspace subdomains not yet validated.
    for domain in &hints.domains {
        if seen_domains.contains(&domain.to_ascii_lowercase()) {
            continue;
        }
        for url in [
            format!("https://{domain}.slack.com/ssb/redirect"),
            format!("https://{domain}.slack.com/"),
        ] {
            let extra = fetch_hints_from_url(&probe_cookie, &url).await;
            let mut found_for_domain = false;
            for token in extra.tokens {
                if !seen_tokens.insert(token.clone()) {
                    continue;
                }
                if let Ok((ws, used_cookie)) = try_validate_token(
                    &token,
                    &active_candidates,
                    cookie_expires_at,
                    source_browser.as_deref(),
                    source_profile.as_deref(),
                )
                .await
                {
                    if seen_ids.insert(ws.id.clone()) {
                        if let Some(d) = ws.domain.as_deref() {
                            seen_domains.insert(d.to_ascii_lowercase());
                        }
                        token_map.insert(ws.id.clone(), token);
                        cookie_map.insert(ws.id.clone(), used_cookie);
                        validated_workspaces.push(ws);
                        found_for_domain = true;
                    }
                }
            }
            if found_for_domain {
                break;
            }
        }
    }

    if validated_workspaces.is_empty() {
        if saw_dbsc_error {
            return Err(AppError::DbscCookieInvalid);
        }
        return Err(AppError::SessionExpired(
            "No active Slack workspace token could be validated from this session.".to_string(),
        ));
    }

    let active_workspace_id = validated_workspaces.first().map(|w| w.id.clone());
    if let Some(first) = validated_workspaces.first_mut() {
        first.is_active = true;
    }

    // Merge with existing credentials for any other workspaces.
    let mut creds = cred_store.load()?.unwrap_or_default();
    creds.d_cookie = d_cookie.to_string();
    creds.cookie_header = working_cookie_header;
    creds.user_agent = DEFAULT_USER_AGENT.to_string();
    creds.cookie_expires_at = cookie_expires_at;
    for (ws_id, tok) in token_map {
        creds.workspace_tokens.insert(ws_id, tok);
    }
    for (ws_id, ck) in cookie_map {
        creds.workspace_cookies.insert(ws_id, ck);
    }

    cred_store.save(&creds)?;
    db.upsert_workspaces(&validated_workspaces, active_workspace_id.as_deref())
        .await?;

    info!(
        workspace_count = validated_workspaces.len(),
        method = import_method,
        "Slack workspaces imported and validated locally"
    );

    Ok(ImportSessionResult {
        workspaces: db.list_workspaces().await?,
        active_workspace_id,
        import_method: import_method.to_string(),
    })
}

async fn try_validate_token(
    token: &str,
    cookie_candidates: &[String],
    cookie_expires_at: Option<i64>,
    source_browser: Option<&str>,
    source_profile: Option<&str>,
) -> AppResult<(Workspace, String)> {
    let mut last_err = AppError::SessionExpired("invalid_auth".to_string());

    for candidate_cookie in cookie_candidates {
        let client = SlackApiClient::new(
            token.to_string(),
            candidate_cookie.clone(),
            DEFAULT_USER_AGENT.to_string(),
        )?;
        match client.auth_test().await {
            Ok(auth) => {
                let icon_url = client.team_icon_url(&auth.team_id).await;
                let domain = auth.url.as_deref().and_then(extract_slack_subdomain);
                let ws = Workspace {
                    id: auth.team_id.clone(),
                    name: auth.team.unwrap_or_else(|| auth.team_id.clone()),
                    domain,
                    url: auth.url,
                    icon_url,
                    user_id: auth.user_id,
                    user_name: auth.user,
                    is_active: false,
                    source_browser: source_browser.map(str::to_string),
                    source_profile: source_profile.map(str::to_string),
                    cookie_expires_at,
                };
                return Ok((ws, candidate_cookie.clone()));
            }
            Err(AppError::DbscCookieInvalid) => {
                last_err = AppError::DbscCookieInvalid;
                continue;
            }
            Err(AppError::SessionExpired(code)) => {
                last_err = AppError::SessionExpired(code);
                continue;
            }
            Err(err) => return Err(err),
        }
    }

    Err(last_err)
}

/// Safely copies Chromium's `Local Storage/leveldb` files into a temp dir and extracts
/// Slack `xoxc-` tokens, team IDs, and workspace subdomains (from `localConfig_v2`).
fn scan_chromium_local_storage(profile_path: &Path) -> DiscoveryHints {
    let leveldb_dir = profile_path.join("Local Storage").join("leveldb");
    if !leveldb_dir.is_dir() {
        return DiscoveryHints::default();
    }

    let Ok(temp_dir) = tempfile::Builder::new()
        .prefix("slacklite-ls-")
        .tempdir()
    else {
        return DiscoveryHints::default();
    };

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(temp_dir.path(), fs::Permissions::from_mode(0o700));
    }

    let mut hints = DiscoveryHints::default();
    let Ok(entries) = fs::read_dir(&leveldb_dir) else {
        return hints;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
        if !matches!(ext, "ldb" | "log") {
            continue;
        }
        // Skip unusually huge files (> 32 MB) to keep memory footprint tiny.
        if fs::metadata(&path).map(|m| m.len() > 32 * 1024 * 1024).unwrap_or(true) {
            continue;
        }
        let dest = temp_dir.path().join(entry.file_name());
        if fs::copy(&path, &dest).is_err() {
            continue;
        }
        if let Ok(bytes) = fs::read(&dest) {
            let text = String::from_utf8_lossy(&bytes);
            if text.contains("slack.com") || text.contains("xoxc-") || text.contains("localConfig_v2") {
                hints.extend(extract_hints_from_text(&text));
            }
        }
    }

    hints
}

fn extract_slack_cookies_native(
    browser_id: BrowserId,
    data_dir: &PathBuf,
    cookies_path: &PathBuf,
    profile_dir: &str,
) -> AppResult<(Zeroizing<String>, Zeroizing<String>, Option<i64>)> {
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

    let mut cookies: Vec<ExtractedCookie> = Vec::new();
    let mut saw_any_row = false;
    let mut last_decrypt_err: Option<AppError> = None;

    for row in rows {
        let (host_key, name, plain_value, encrypted_value, expires_utc) = row?;
        saw_any_row = true;

        let expires_at = webkit_micros_to_unix_secs(expires_utc);
        if is_expired_unix_secs(expires_at) {
            continue;
        }

        let value = if !plain_value.is_empty() {
            Zeroizing::new(plain_value)
        } else if !encrypted_value.is_empty() {
            match decrypt_chromium_cookie(browser_id, data_dir, &encrypted_value, db_meta_version) {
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

    if !saw_any_row {
        return Err(AppError::NoSlackSession(profile_dir.to_string()));
    }

    // Keep only cookies scoped to slack.com / .slack.com / app.slack.com.
    let mut by_name: HashMap<String, ExtractedCookie> = HashMap::new();
    for cookie in cookies {
        let host = cookie.host_key.to_ascii_lowercase();
        let rank = match host.as_str() {
            ".slack.com" => 3,
            "slack.com" => 2,
            "app.slack.com" => 1,
            _ => continue,
        };
        let replace = match by_name.get(&cookie.name) {
            None => true,
            Some(existing) => {
                let existing_rank = match existing.host_key.to_ascii_lowercase().as_str() {
                    ".slack.com" => 3,
                    "slack.com" => 2,
                    "app.slack.com" => 1,
                    _ => 0,
                };
                rank > existing_rank
            }
        };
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
    let d_expires = d_entry.expires_at;

    let mut header_parts = Vec::with_capacity(by_name.len());
    for entry in by_name.values() {
        header_parts.push(format!("{}={}", entry.name, entry.value.as_str()));
    }
    let cookie_header = Zeroizing::new(header_parts.join("; "));

    Ok((d_cookie, cookie_header, d_expires))
}

fn build_discovery_client(cookie_header: &str) -> AppResult<reqwest::Client> {
    let mut headers = HeaderMap::new();
    headers.insert(
        COOKIE,
        HeaderValue::from_str(cookie_header)
            .map_err(|_| AppError::Internal("Invalid cookie header characters".into()))?,
    );
    headers.insert(USER_AGENT, HeaderValue::from_static(DEFAULT_USER_AGENT));

    reqwest::Client::builder()
        .default_headers(headers)
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| AppError::Network(format!("HTTP client initialization failed: {e}")))
}

/// Fetches multiple Slack web endpoints to discover ALL signed-in workspaces, team IDs,
/// workspace subdomains, and `xoxc-` tokens associated with the `d` cookie.
async fn discover_from_slack_web(cookie_header: &str) -> AppResult<DiscoveryHints> {
    let client = build_discovery_client(cookie_header)?;
    let mut combined = DiscoveryHints::default();
    let mut any_response = false;
    let mut last_network_err: Option<String> = None;

    for endpoint in [
        "https://app.slack.com/client",
        "https://app.slack.com/auth?app=client",
        "https://slack.com/your-workspaces",
        "https://slack.com/signin",
        "https://slack.com/ssb/redirect",
    ] {
        match client.get(endpoint).send().await {
            Ok(resp) => {
                any_response = true;
                let final_url = resp.url().to_string();
                let mut page_hints = extract_hints_from_text(&final_url);

                for header_val in resp.headers().get_all(SET_COOKIE) {
                    if let Ok(raw) = header_val.to_str() {
                        if let Some(pair) = raw.split(';').next() {
                            if let Some((name, value)) = pair.split_once('=') {
                                let name = name.trim();
                                let value = value.trim();
                                if !name.is_empty() && !value.is_empty() {
                                    page_hints
                                        .refreshed_cookies
                                        .push((name.to_string(), value.to_string()));
                                }
                            }
                        }
                    }
                }

                if let Ok(body) = resp.text().await {
                    page_hints.extend(extract_hints_from_text(&body));
                }
                combined.extend(page_hints);
            }
            Err(e) => {
                last_network_err = Some(e.to_string());
            }
        }
    }

    if !any_response {
        if let Some(err) = last_network_err {
            return Err(AppError::Network(format!("Could not reach Slack: {err}")));
        }
    }

    Ok(combined)
}

async fn fetch_hints_from_url(cookie_header: &str, url: &str) -> DiscoveryHints {
    let Ok(client) = build_discovery_client(cookie_header) else {
        return DiscoveryHints::default();
    };
    let Ok(resp) = client.get(url).send().await else {
        return DiscoveryHints::default();
    };
    let final_url = resp.url().to_string();
    let mut hints = extract_hints_from_text(&final_url);
    if let Ok(body) = resp.text().await {
        hints.extend(extract_hints_from_text(&body));
    }
    hints
}

fn extract_hints_from_text(raw: &str) -> DiscoveryHints {
    let normalized = raw.replace("\\/", "/");
    let token_re = Regex::new(r"xoxc-[A-Za-z0-9-]+").expect("valid token regex");
    let subdomain_re =
        Regex::new(r"https://([a-zA-Z0-9][a-zA-Z0-9-]{1,62})\.slack\.com").expect("valid url regex");
    let client_team_re =
        Regex::new(r"/client/(T[A-Z0-9]{8,14})").expect("valid client team regex");
    let json_team_re = Regex::new(r#""(?:team_id|id)"\s*:\s*"(T[A-Z0-9]{8,14})""#)
        .expect("valid json team regex");

    let mut hints = DiscoveryHints::default();
    let mut seen_tokens = HashSet::new();
    for m in token_re.find_iter(&normalized) {
        let tok = m.as_str().to_string();
        if seen_tokens.insert(tok.clone()) {
            hints.tokens.push(tok);
        }
    }

    let mut seen_domains = HashSet::new();
    for cap in subdomain_re.captures_iter(&normalized) {
        if let Some(sub) = cap.get(1) {
            let lower = sub.as_str().to_ascii_lowercase();
            if !SYSTEM_SUBDOMAINS.contains(&lower.as_str()) && seen_domains.insert(lower.clone()) {
                hints.domains.push(lower);
            }
        }
    }

    let mut seen_teams = HashSet::new();
    for re in [&client_team_re, &json_team_re] {
        for cap in re.captures_iter(&normalized) {
            if let Some(tid) = cap.get(1) {
                let id = tid.as_str().to_string();
                if seen_teams.insert(id.clone()) {
                    hints.team_ids.push(id);
                }
            }
        }
    }

    hints
}

fn merge_cookie_headers(base_header: &str, updates: &[(String, String)]) -> String {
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

fn extract_slack_subdomain(url_str: &str) -> Option<String> {
    let parsed = Url::parse(url_str).ok()?;
    let host = parsed.host_str()?;
    let first = host.split('.').next()?.to_ascii_lowercase();
    if first.is_empty() || SYSTEM_SUBDOMAINS.contains(&first.as_str()) {
        None
    } else {
        Some(first)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_multiple_workspaces_tokens_and_filters_system_hosts() {
        let sample = r#"
            {"teams":{
                "T01AAAA1111":{"id":"T01AAAA1111","domain":"na21nakamoto","url":"https:\/\/na21nakamoto.slack.com\/","token":"xoxc-111-aaa"},
                "T02BBBB2222":{"id":"T02BBBB2222","domain":"bsnipalet","url":"https:\/\/bsnipalet.slack.com\/","token":"xoxc-222-bbb"},
                "T03CCCC3333":{"id":"T03CCCC3333","domain":"systemidnp","url":"https:\/\/systemidnp.slack.com\/"}
            }}
            <a href="https://vietis-vn.slack.com/ssb/redirect">Launch</a>
            <a href="https://app.slack.com/client/T04DDDD4444">App</a>
            <img src="https://files.slack.com/x.png" />
        "#;

        let hints = extract_hints_from_text(sample);
        assert_eq!(hints.tokens, vec!["xoxc-111-aaa", "xoxc-222-bbb"]);
        assert!(hints.domains.contains(&"na21nakamoto".to_string()));
        assert!(hints.domains.contains(&"bsnipalet".to_string()));
        assert!(hints.domains.contains(&"systemidnp".to_string()));
        assert!(hints.domains.contains(&"vietis-vn".to_string()));
        assert!(!hints.domains.contains(&"app".to_string()));
        assert!(!hints.domains.contains(&"files".to_string()));
        assert!(hints.team_ids.contains(&"T01AAAA1111".to_string()));
        assert!(hints.team_ids.contains(&"T03CCCC3333".to_string()));
        assert!(hints.team_ids.contains(&"T04DDDD4444".to_string()));
    }
}
