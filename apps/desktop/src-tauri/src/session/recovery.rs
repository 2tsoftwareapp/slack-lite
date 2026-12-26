use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use tokio::sync::Mutex;
use tracing::{info, warn};

use crate::database::LocalDatabase;
use crate::error::{AppError, AppResult};
use crate::models::BrowserId;
use crate::session::discovery::{extract_slack_subdomain, fetch_hints_from_url};
use crate::session::import::import_from_browser_profile;
use crate::session::storage::CredentialStore;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

const RECOVERY_COOLDOWN: Duration = Duration::from_secs(30);

/// Single-flight, cooldown-guarded automatic auth recovery modeled after
/// `2tsoftwareapp/slack-cli`'s `SessionManager.recover()`:
///   Stage 1: Refresh `xoxc-` token over HTTPS using the existing stored `d` cookie.
///   Stage 2: Re-import fresh cookies/tokens from the previously authorized browser profile.
#[derive(Clone, Default)]
pub struct SessionRecovery {
    state: Arc<Mutex<RecoveryState>>,
}

#[derive(Default)]
struct RecoveryState {
    last_attempt: HashMap<String, (Instant, bool)>,
}

impl SessionRecovery {
    pub fn new() -> Self {
        Self::default()
    }

    pub async fn recover_workspace(
        &self,
        workspace_id: &str,
        cred_store: &CredentialStore,
        db: &LocalDatabase,
        force: bool,
    ) -> AppResult<()> {
        let mut guard = self.state.lock().await;

        if !force {
            if let Some((when, succeeded)) = guard.last_attempt.get(workspace_id) {
                if when.elapsed() < RECOVERY_COOLDOWN {
                    return if *succeeded {
                        Ok(())
                    } else {
                        Err(AppError::SessionExpired("recovery_cooldown".to_string()))
                    };
                }
            }
        }

        let result = run_two_stage_recovery(workspace_id, cred_store, db).await;
        guard
            .last_attempt
            .insert(workspace_id.to_string(), (Instant::now(), result.is_ok()));
        result
    }
}

async fn run_two_stage_recovery(
    workspace_id: &str,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
) -> AppResult<()> {
    let ws = db
        .get_workspace(workspace_id)
        .await?
        .ok_or_else(|| AppError::WorkspaceNotFound(workspace_id.to_string()))?;

    // Stage 1: Fast HTTP token refresh using the already-stored `d` cookie (no browser read).
    if let Ok(Some(mut creds)) = cred_store.load() {
        let cookie_header = creds.cookie_header_for(workspace_id);
        if !cookie_header.trim().is_empty() {
            info!(
                workspace_id,
                "Auto-recovery stage 1: refreshing xoxc token from stored cookie"
            );
            let mut probe_urls = vec![
                format!("https://app.slack.com/auth?app=client&team={workspace_id}"),
                format!("https://app.slack.com/client/{workspace_id}"),
            ];
            if let Some(domain) = ws.domain.as_deref() {
                probe_urls.push(format!("https://{domain}.slack.com/ssb/redirect"));
                probe_urls.push(format!("https://{domain}.slack.com/customize/emoji"));
            }

            let mut candidate_cookies = vec![cookie_header.clone()];
            if !creds.d_cookie.is_empty() {
                let minimal = format!("d={}", creds.d_cookie);
                if !candidate_cookies.contains(&minimal) {
                    candidate_cookies.push(minimal);
                }
            }

            for url in &probe_urls {
                let mut hints = fetch_hints_from_url(&cookie_header, url).await;
                if hints.tokens.is_empty() && candidate_cookies.len() > 1 {
                    hints = fetch_hints_from_url(&candidate_cookies[1], url).await;
                }
                for token in hints.tokens {
                    for ck in &candidate_cookies {
                        let Ok(client) = SlackApiClient::new(
                            token.clone(),
                            ck.clone(),
                            DEFAULT_USER_AGENT.to_string(),
                        ) else {
                            continue;
                        };
                        if let Ok(auth) = client.auth_test().await {
                            if auth.team_id == workspace_id {
                                creds
                                    .workspace_tokens
                                    .insert(workspace_id.to_string(), token);
                                creds
                                    .workspace_cookies
                                    .insert(workspace_id.to_string(), ck.clone());
                                cred_store.save(&creds)?;

                                let mut updated = ws.clone();
                                if let Some(team) = auth.team {
                                    updated.name = team;
                                }
                                if updated.domain.is_none() {
                                    updated.domain =
                                        auth.url.as_deref().and_then(extract_slack_subdomain);
                                }
                                let _ = db.upsert_workspaces(&[updated], None).await;
                                info!(workspace_id, "Auto-recovery stage 1 succeeded");
                                return Ok(());
                            }
                        }
                    }
                }
            }
        }
    }

    // Stage 2: Re-import from the previously user-authorized browser profile (mirrors slack-cli).
    if let (Some(browser_str), Some(profile_dir)) =
        (ws.source_browser.as_deref(), ws.source_profile.as_deref())
    {
        if let Some(browser_id) = parse_browser_id(browser_str) {
            info!(
                workspace_id,
                browser = browser_str,
                profile = profile_dir,
                "Auto-recovery stage 2: re-importing from previously authorized browser profile"
            );
            match import_from_browser_profile(browser_id, profile_dir, true, cred_store, db).await {
                Ok(_) => {
                    if let Ok(Some(creds)) = cred_store.load() {
                        if let Some(token) = creds.token_for(workspace_id) {
                            let client = SlackApiClient::new(
                                token.to_string(),
                                creds.cookie_header_for(workspace_id),
                                DEFAULT_USER_AGENT.to_string(),
                            )?;
                            if client.auth_test().await.is_ok() {
                                info!(workspace_id, "Auto-recovery stage 2 succeeded");
                                return Ok(());
                            }
                        }
                    }
                }
                Err(err) => {
                    warn!(workspace_id, error = %err, "Auto-recovery stage 2 failed");
                }
            }
        }
    }

    Err(AppError::SessionExpired("auto_recovery_failed".to_string()))
}

pub fn is_recoverable_auth_error(err: &AppError) -> bool {
    matches!(
        err,
        AppError::SessionExpired(_) | AppError::DbscCookieInvalid
    )
}

fn parse_browser_id(raw: &str) -> Option<BrowserId> {
    match raw.to_ascii_lowercase().as_str() {
        "chrome" => Some(BrowserId::Chrome),
        "chromium" => Some(BrowserId::Chromium),
        "edge" => Some(BrowserId::Edge),
        "brave" => Some(BrowserId::Brave),
        "firefox" => Some(BrowserId::Firefox),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_known_browser_ids_and_ignores_webview() {
        assert_eq!(parse_browser_id("chrome"), Some(BrowserId::Chrome));
        assert_eq!(parse_browser_id("edge"), Some(BrowserId::Edge));
        assert_eq!(parse_browser_id("brave"), Some(BrowserId::Brave));
        assert_eq!(parse_browser_id("webview"), None);
    }

    #[test]
    fn classifies_recoverable_auth_errors() {
        assert!(is_recoverable_auth_error(&AppError::SessionExpired(
            "invalid_auth".into()
        )));
        assert!(is_recoverable_auth_error(&AppError::DbscCookieInvalid));
        assert!(!is_recoverable_auth_error(&AppError::Network(
            "offline".into()
        )));
    }
}
