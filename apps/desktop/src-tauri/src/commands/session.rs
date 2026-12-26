use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
use tracing::{info, warn};
use url::Url;

use crate::error::{AppError, AppResult};
use crate::models::{
    BrowserId, BrowserProfile, DetectedBrowser, ImportSessionResult, SessionStatus,
};
use crate::session::browser::{detect_installed_browsers, resolve_browser_data_dir};
use crate::session::firefox::list_firefox_profiles;
use crate::session::import::{import_from_browser_profile, import_from_d_cookie};
use crate::session::profile::list_chromium_profiles;
use crate::session::validation::validate_workspace_session;
use crate::state::AppState;

const LOGIN_WINDOW_LABEL: &str = "slack-login";
const SLACK_CLIENT_URL: &str = "https://app.slack.com/client";

#[tauri::command]
pub async fn detect_browsers() -> AppResult<Vec<DetectedBrowser>> {
    tokio::task::spawn_blocking(detect_installed_browsers)
        .await
        .map_err(|e| AppError::Internal(format!("Browser detection task failed: {e}")))
}

#[tauri::command]
pub async fn list_browser_profiles(browser_id: BrowserId) -> AppResult<Vec<BrowserProfile>> {
    tokio::task::spawn_blocking(move || {
        let data_dir = resolve_browser_data_dir(browser_id)?;
        if browser_id == BrowserId::Firefox {
            list_firefox_profiles(&data_dir, true)
        } else {
            list_chromium_profiles(browser_id, &data_dir, true)
        }
    })
    .await
    .map_err(|e| AppError::Internal(format!("Profile listing task failed: {e}")))?
}

#[tauri::command]
pub async fn import_session(
    browser_id: BrowserId,
    profile_dir: String,
    consent_granted: bool,
    state: State<'_, AppState>,
) -> AppResult<ImportSessionResult> {
    import_from_browser_profile(
        browser_id,
        &profile_dir,
        consent_granted,
        &state.cred_store,
        &state.db,
    )
    .await
}

/// Ephemeral Tauri Webview fallback when native cookie decryption is unavailable
/// (e.g. Windows App-Bound Encryption, Keychain denied, or no existing browser session).
/// No Tauri IPC permissions are granted to the remote Slack page; Rust inspects the
/// webview cookie store directly and destroys the window upon capture.
#[tauri::command]
pub async fn start_webview_login(app: AppHandle, workspace_url: Option<String>) -> AppResult<()> {
    if let Some(existing) = app.get_webview_window(LOGIN_WINDOW_LABEL) {
        let _ = existing.set_focus();
        return Ok(());
    }

    let target_url = match workspace_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(raw) => {
            let parsed = Url::parse(raw)
                .map_err(|e| AppError::Internal(format!("Invalid workspace URL: {e}")))?;
            if !crate::slack::files::is_slack_host_url(&parsed) {
                return Err(AppError::Internal(
                    "Refused to open non-Slack URL in sign-in window.".into(),
                ));
            }
            parsed
        }
        None => Url::parse(SLACK_CLIENT_URL)
            .map_err(|e| AppError::Internal(format!("Invalid Slack URL: {e}")))?,
    };

    let login_window =
        WebviewWindowBuilder::new(&app, LOGIN_WINDOW_LABEL, WebviewUrl::External(target_url))
            .title("Sign in to Slack — SlackLite")
            .inner_size(1020.0, 740.0)
            .center()
            .resizable(true)
            .build()
            .map_err(|e| AppError::Internal(format!("Could not open Slack sign-in window: {e}")))?;

    let app_handle = app.clone();
    tauri::async_runtime::spawn(async move {
        let app_origin = Url::parse("https://app.slack.com").expect("valid URL");
        let root_origin = Url::parse("https://slack.com").expect("valid URL");
        let max_polls = 300; // 5 minutes at 1s interval

        for _ in 0..max_polls {
            tokio::time::sleep(Duration::from_secs(1)).await;

            let Some(win) = app_handle.get_webview_window(LOGIN_WINDOW_LABEL) else {
                info!("Slack login window closed by user");
                let _ = app_handle.emit("session:webview-cancelled", ());
                return;
            };

            let mut cookie_map = std::collections::HashMap::<String, String>::new();
            for origin in [&app_origin, &root_origin] {
                if let Ok(list) = win.cookies_for_url(origin.clone()) {
                    for c in list {
                        if !c.value().trim().is_empty() {
                            cookie_map.insert(c.name().to_string(), c.value().to_string());
                        }
                    }
                }
            }

            let Some(d_val) = cookie_map.get("d").cloned() else {
                continue;
            };

            let cookie_header = cookie_map
                .iter()
                .map(|(k, v)| format!("{k}={v}"))
                .collect::<Vec<_>>()
                .join("; ");

            let state = app_handle.state::<AppState>();
            match import_from_d_cookie(
                &d_val,
                &cookie_header,
                None,
                Some("webview".to_string()),
                Some("ephemeral".to_string()),
                "webview_login",
                &state.cred_store,
                &state.db,
            )
            .await
            {
                Ok(result) => {
                    let _ = win.clear_all_browsing_data();
                    let _ = win.close();
                    let _ = app_handle.emit("session:imported", result);
                    return;
                }
                Err(AppError::SessionExpired(_)) => {
                    // User may still be mid-SSO redirect; keep polling until Slack finishes auth.
                    continue;
                }
                Err(err) => {
                    warn!(error = %err, "Webview session capture attempt failed");
                    continue;
                }
            }
        }

        let _ = login_window.clear_all_browsing_data();
        let _ = login_window.close();
        let _ = app_handle.emit("session:webview-timeout", ());
    });

    Ok(())
}

fn launch_system_url(url_str: &str) -> AppResult<()> {
    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open").arg(url_str).status();

    #[cfg(target_os = "windows")]
    let status = std::process::Command::new("cmd")
        .args(["/C", "start", "", url_str])
        .status();

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    let status = std::process::Command::new("xdg-open").arg(url_str).status();

    match status {
        Ok(s) if s.success() => Ok(()),
        Ok(s) => Err(AppError::Internal(format!(
            "System browser launcher exited with status {s}"
        ))),
        Err(e) => Err(AppError::Internal(format!(
            "Could not launch system browser: {e}"
        ))),
    }
}

#[tauri::command]
pub async fn open_slack_in_browser(workspace_url: Option<String>) -> AppResult<()> {
    let target_url = match workspace_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(raw) => {
            let parsed = Url::parse(raw)
                .map_err(|e| AppError::Internal(format!("Invalid workspace URL: {e}")))?;
            if !crate::slack::files::is_slack_host_url(&parsed) {
                return Err(AppError::Internal(
                    "Refused to open non-Slack URL in browser.".into(),
                ));
            }
            parsed
        }
        None => Url::parse(SLACK_CLIENT_URL)
            .map_err(|e| AppError::Internal(format!("Invalid Slack URL: {e}")))?,
    };

    launch_system_url(target_url.as_str())
}

#[tauri::command]
pub async fn open_external_url(url: String) -> AppResult<()> {
    let trimmed = url.trim();
    let parsed = Url::parse(trimmed)
        .map_err(|e| AppError::Internal(format!("Invalid external URL: {e}")))?;
    if !matches!(parsed.scheme(), "http" | "https" | "mailto") {
        return Err(AppError::Internal(format!(
            "Refused to open unsupported URL scheme: {}",
            parsed.scheme()
        )));
    }
    launch_system_url(parsed.as_str())
}

#[tauri::command]
pub async fn validate_session(
    workspace_id: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<SessionStatus> {
    validate_workspace_session(
        workspace_id.as_deref(),
        &state.cred_store,
        &state.db,
        &state.recovery,
        true,
    )
    .await
}

#[tauri::command]
pub async fn refresh_session(
    workspace_id: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<SessionStatus> {
    let target_id = match workspace_id {
        Some(id) => Some(id),
        None => state
            .db
            .list_workspaces()
            .await?
            .into_iter()
            .find(|w| w.is_active)
            .map(|w| w.id),
    };

    if let Some(id) = target_id.as_deref() {
        let _ = state
            .recovery
            .recover_workspace(id, &state.cred_store, &state.db, true)
            .await;
    }

    validate_workspace_session(
        target_id.as_deref(),
        &state.cred_store,
        &state.db,
        &state.recovery,
        false,
    )
    .await
}

#[tauri::command]
pub async fn disconnect_workspace(
    workspace_id: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state.cred_store.remove_workspace(&workspace_id)?;
    state.db.delete_workspace_data(&workspace_id).await?;
    Ok(())
}
