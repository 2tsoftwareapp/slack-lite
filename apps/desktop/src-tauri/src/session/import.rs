use std::collections::{HashMap, HashSet};

use tracing::info;

use crate::database::LocalDatabase;
use crate::error::{AppError, AppResult};
use crate::models::{BrowserId, ImportSessionResult, Workspace};
use crate::session::browser::resolve_browser_data_dir;
use crate::session::cookies::{extract_slack_cookies_native, merge_cookie_headers};
use crate::session::discovery::{
    discover_from_slack_web, extract_slack_subdomain, fetch_hints_from_url,
    scan_chromium_local_storage, DiscoveryHints,
};
use crate::session::firefox::extract_firefox_slack_cookies;
use crate::session::profile::find_cookies_path;
use crate::session::storage::CredentialStore;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

struct ValidationContext<'a> {
    cookie_candidates: Vec<String>,
    cookie_expires_at: Option<i64>,
    source_browser: Option<&'a str>,
    source_profile: Option<&'a str>,
    workspaces: Vec<Workspace>,
    token_map: HashMap<String, String>,
    cookie_map: HashMap<String, String>,
    seen_ids: HashSet<String>,
    seen_domains: HashSet<String>,
    seen_tokens: HashSet<String>,
    working_cookie_header: String,
    saw_dbsc_error: bool,
}

impl<'a> ValidationContext<'a> {
    fn new(
        cookie_candidates: Vec<String>,
        working_cookie_header: String,
        cookie_expires_at: Option<i64>,
        source_browser: Option<&'a str>,
        source_profile: Option<&'a str>,
    ) -> Self {
        Self {
            cookie_candidates,
            cookie_expires_at,
            source_browser,
            source_profile,
            workspaces: Vec::new(),
            token_map: HashMap::new(),
            cookie_map: HashMap::new(),
            seen_ids: HashSet::new(),
            seen_domains: HashSet::new(),
            seen_tokens: HashSet::new(),
            working_cookie_header,
            saw_dbsc_error: false,
        }
    }

    async fn try_register_token(&mut self, token: &str) -> AppResult<bool> {
        if !self.seen_tokens.insert(token.to_string()) {
            return Ok(false);
        }

        match try_validate_token(
            token,
            &self.cookie_candidates,
            self.cookie_expires_at,
            self.source_browser,
            self.source_profile,
        )
        .await
        {
            Ok((ws, used_cookie)) => {
                self.prioritize_working_cookie(&used_cookie);
                if self.seen_ids.insert(ws.id.clone()) {
                    if let Some(d) = ws.domain.as_deref() {
                        self.seen_domains.insert(d.to_ascii_lowercase());
                    }
                    self.token_map.insert(ws.id.clone(), token.to_string());
                    self.cookie_map.insert(ws.id.clone(), used_cookie);
                    self.workspaces.push(ws);
                    return Ok(true);
                }
                Ok(false)
            }
            Err(AppError::DbscCookieInvalid) => {
                self.saw_dbsc_error = true;
                Ok(false)
            }
            Err(AppError::SessionExpired(_)) => Ok(false),
            Err(err) => Err(err),
        }
    }

    fn prioritize_working_cookie(&mut self, used_cookie: &str) {
        self.working_cookie_header = used_cookie.to_string();
        if self.cookie_candidates.first().map(String::as_str) != Some(used_cookie) {
            self.cookie_candidates.retain(|c| c != used_cookie);
            self.cookie_candidates.insert(0, used_cookie.to_string());
        }
    }
}

/// Imports a Slack session from a user-authorized Chromium profile.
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

    let (extracted, mut profile_hints) = if browser_id == BrowserId::Firefox {
        let cookies_path = profile_path.join("cookies.sqlite");
        if !cookies_path.is_file() {
            return Err(AppError::NoSlackSession(profile_dir.to_string()));
        }
        let extracted = extract_firefox_slack_cookies(&cookies_path, profile_dir)?;
        (extracted, DiscoveryHints::default())
    } else {
        let cookies_path = find_cookies_path(&profile_path)
            .ok_or_else(|| AppError::NoSlackSession(profile_dir.to_string()))?;
        let extracted = extract_slack_cookies_native(
            browser_id,
            &data_dir,
            &cookies_path,
            profile_dir,
            cred_store,
        )?;
        let hints = scan_chromium_local_storage(&profile_path);
        (extracted, hints)
    };
    // Seed hints with already-known workspaces from SQLite so re-imports never miss them.
    if let Ok(existing) = db.list_workspaces().await {
        let mut known = DiscoveryHints::default();
        for ws in existing {
            known.team_ids.push(ws.id);
            if let Some(domain) = ws.domain {
                known.domains.push(domain);
            }
        }
        profile_hints.extend(known);
    }

    import_from_d_cookie_with_hints(
        &extracted.d_cookie,
        &extracted.cookie_header,
        extracted.cookie_expires_at,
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
    mut hints: DiscoveryHints,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
) -> AppResult<ImportSessionResult> {
    let effective_cookie_header = if cookie_header.trim().is_empty() {
        format!("d={d_cookie}")
    } else {
        cookie_header.to_string()
    };

    hints.extend(discover_from_slack_web(&effective_cookie_header).await?);

    let cookie_candidates = build_cookie_candidates(
        &effective_cookie_header,
        d_cookie,
        &hints.refreshed_cookies,
    );

    let probe_cookie_header = effective_cookie_header.clone();
    let mut ctx = ValidationContext::new(
        cookie_candidates,
        effective_cookie_header,
        cookie_expires_at,
        source_browser.as_deref(),
        source_profile.as_deref(),
    );

    for token in &hints.tokens {
        ctx.try_register_token(token).await?;
    }

    for team_id in &hints.team_ids {
        if ctx.seen_ids.contains(team_id) {
            continue;
        }
        let url = format!("https://app.slack.com/client/{team_id}");
        let extra = fetch_hints_from_url(&probe_cookie_header, &url).await;
        for token in &extra.tokens {
            let _ = ctx.try_register_token(token).await;
        }
    }

    for domain in &hints.domains {
        if ctx.seen_domains.contains(&domain.to_ascii_lowercase()) {
            continue;
        }
        let minimal_d = format!("d={d_cookie}");
        for url in [
            format!("https://{domain}.slack.com/ssb/redirect"),
            format!("https://{domain}.slack.com/customize/emoji"),
        ] {
            let mut extra = fetch_hints_from_url(&probe_cookie_header, &url).await;
            if extra.tokens.is_empty() && probe_cookie_header != minimal_d {
                extra = fetch_hints_from_url(&minimal_d, &url).await;
            }
            let mut hydrated = false;
            for token in &extra.tokens {
                if ctx.try_register_token(token).await.unwrap_or(false) {
                    hydrated = true;
                }
            }
            if hydrated {
                break;
            }
        }
    }

    if ctx.workspaces.is_empty() {
        if ctx.saw_dbsc_error {
            return Err(AppError::DbscCookieInvalid);
        }
        return Err(AppError::SessionExpired(
            "No active Slack workspace token could be validated from this session.".to_string(),
        ));
    }

    let active_workspace_id = ctx.workspaces.first().map(|w| w.id.clone());
    if let Some(first) = ctx.workspaces.first_mut() {
        first.is_active = true;
    }

    let mut creds = cred_store.load()?.unwrap_or_default();
    creds.d_cookie = d_cookie.to_string();
    creds.cookie_header = ctx.working_cookie_header;
    creds.user_agent = DEFAULT_USER_AGENT.to_string();
    creds.cookie_expires_at = cookie_expires_at;
    creds.workspace_tokens.extend(ctx.token_map);
    creds.workspace_cookies.extend(ctx.cookie_map);

    cred_store.save(&creds)?;
    db.upsert_workspaces(&ctx.workspaces, active_workspace_id.as_deref())
        .await?;

    info!(
        workspace_count = ctx.workspaces.len(),
        method = import_method,
        "Slack workspaces imported and validated locally"
    );

    Ok(ImportSessionResult {
        workspaces: db.list_workspaces().await?,
        active_workspace_id,
        import_method: import_method.to_string(),
    })
}

fn build_cookie_candidates(
    effective_header: &str,
    d_cookie: &str,
    refreshed: &[(String, String)],
) -> Vec<String> {
    let merged = merge_cookie_headers(effective_header, refreshed);
    let minimal = format!("d={d_cookie}");
    let mut candidates = vec![merged];
    for candidate in [effective_header.to_string(), minimal] {
        if !candidates.contains(&candidate) {
            candidates.push(candidate);
        }
    }
    candidates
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
            }
            Err(AppError::SessionExpired(code)) => {
                last_err = AppError::SessionExpired(code);
            }
            Err(err) => return Err(err),
        }
    }

    Err(last_err)
}
