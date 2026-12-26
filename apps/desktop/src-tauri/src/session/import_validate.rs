use std::collections::{HashMap, HashSet};

use crate::error::{AppError, AppResult};
use crate::models::Workspace;
use crate::session::discovery::extract_slack_subdomain;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

/// Tracks deduplicated workspaces, tokens, and cookie candidates while validating
/// discovered Slack tokens during browser-profile session import.
pub(super) struct ValidationContext<'a> {
    pub cookie_candidates: Vec<String>,
    pub cookie_expires_at: Option<i64>,
    pub source_browser: Option<&'a str>,
    pub source_profile: Option<&'a str>,
    pub workspaces: Vec<Workspace>,
    pub token_map: HashMap<String, String>,
    pub cookie_map: HashMap<String, String>,
    pub seen_ids: HashSet<String>,
    pub seen_domains: HashSet<String>,
    pub seen_tokens: HashSet<String>,
    pub working_cookie_header: String,
    pub saw_dbsc_error: bool,
}

impl<'a> ValidationContext<'a> {
    pub fn new(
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

    pub async fn try_register_token(&mut self, token: &str) -> AppResult<bool> {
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

pub(super) async fn try_validate_token(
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
