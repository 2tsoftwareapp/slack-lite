use crate::database::LocalDatabase;
use crate::error::{AppError, AppResult};
use crate::models::{SessionHealth, SessionStatus, Workspace};
use crate::session::expiration::is_expired_unix_secs;
use crate::session::recovery::SessionRecovery;
use crate::session::storage::CredentialStore;
use crate::slack::client::{SlackApiClient, DEFAULT_USER_AGENT};

pub async fn validate_workspace_session(
    workspace_id: Option<&str>,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
    recovery: &SessionRecovery,
    allow_auto_recover: bool,
) -> AppResult<SessionStatus> {
    let workspaces = db.list_workspaces().await?;
    let workspace = match workspace_id {
        Some(id) => workspaces.into_iter().find(|w| w.id == id),
        None => workspaces
            .iter()
            .find(|w| w.is_active)
            .cloned()
            .or_else(|| workspaces.into_iter().next()),
    };

    let Some(ws) = workspace else {
        return Ok(SessionStatus {
            health: SessionHealth::Missing,
            workspace: None,
            cookie_expires_at: None,
            error_code: Some("no_workspace".to_string()),
            message: Some("No workspace connected yet.".to_string()),
        });
    };

    let initial = check_once(&ws, cred_store, db).await?;
    if initial.health != SessionHealth::Expired || !allow_auto_recover {
        return Ok(initial);
    }

    if recovery
        .recover_workspace(&ws.id, cred_store, db, false)
        .await
        .is_ok()
    {
        let refreshed_ws = db.get_workspace(&ws.id).await?.unwrap_or(ws);
        return check_once(&refreshed_ws, cred_store, db).await;
    }

    Ok(initial)
}

async fn check_once(
    ws: &Workspace,
    cred_store: &CredentialStore,
    db: &LocalDatabase,
) -> AppResult<SessionStatus> {
    let Some(creds) = cred_store.load()? else {
        return Ok(SessionStatus {
            health: SessionHealth::Expired,
            workspace: Some(ws.clone()),
            cookie_expires_at: None,
            error_code: Some("missing_credentials".to_string()),
            message: Some("Stored session credentials are missing.".to_string()),
        });
    };

    if is_expired_unix_secs(creds.cookie_expires_at) {
        return Ok(SessionStatus {
            health: SessionHealth::Expired,
            workspace: Some(ws.clone()),
            cookie_expires_at: creds.cookie_expires_at,
            error_code: Some("cookie_expired".to_string()),
            message: Some("Imported browser session cookie has expired.".to_string()),
        });
    }

    let Some(token) = creds.token_for(&ws.id) else {
        return Ok(SessionStatus {
            health: SessionHealth::Expired,
            workspace: Some(ws.clone()),
            cookie_expires_at: creds.cookie_expires_at,
            error_code: Some("missing_token".to_string()),
            message: Some("No token found for this workspace.".to_string()),
        });
    };

    let user_agent = if creds.user_agent.is_empty() {
        DEFAULT_USER_AGENT.to_string()
    } else {
        creds.user_agent.clone()
    };

    let client = SlackApiClient::new(
        token.to_string(),
        creds.cookie_header_for(&ws.id),
        user_agent,
    )?;

    match client.auth_test().await {
        Ok(auth) => {
            let mut updated = ws.clone();
            if let Some(team) = auth.team {
                updated.name = team;
            }
            if auth.user_id.is_some() {
                updated.user_id = auth.user_id;
            }
            if auth.user.is_some() {
                updated.user_name = auth.user;
            }
            let _ = db.upsert_workspaces(&[updated.clone()], None).await;

            Ok(SessionStatus {
                health: SessionHealth::Valid,
                workspace: Some(updated),
                cookie_expires_at: creds.cookie_expires_at,
                error_code: None,
                message: None,
            })
        }
        Err(AppError::SessionExpired(code)) => {
            tracing::warn!(workspace_id = %ws.id, error_code = %code, "Workspace session validation failed");
            Ok(SessionStatus {
                health: SessionHealth::Expired,
                workspace: Some(ws.clone()),
                cookie_expires_at: creds.cookie_expires_at,
                error_code: Some(code),
                message: Some(
                    "Session expired or revoked by Slack. Click Refresh auth or re-import.".into(),
                ),
            })
        }
        Err(AppError::DbscCookieInvalid) => {
            tracing::warn!(workspace_id = %ws.id, error_code = "dbsc_cookie_invalid", "Workspace rejected copied cookie (DBSC)");
            Ok(SessionStatus {
                health: SessionHealth::Expired,
                workspace: Some(ws.clone()),
                cookie_expires_at: creds.cookie_expires_at,
                error_code: Some("dbsc_cookie_invalid".to_string()),
                message: Some(
                    "This workspace enforces Chrome DBSC (dbsc_cookie_invalid). Sign in via the Slack window to create a non-DBSC session."
                        .into(),
                ),
            })
        }
        Err(err) => Ok(SessionStatus {
            health: SessionHealth::Error,
            workspace: Some(ws.clone()),
            cookie_expires_at: creds.cookie_expires_at,
            error_code: Some(err.to_payload().code.to_string()),
            message: Some(err.to_string()),
        }),
    }
}
