use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

use serde::Deserialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;
use url::Url;

use crate::error::{AppError, AppResult};
use crate::models::{UpdateCheckResult, UpdateProgressEvent};

const UPDATER_ENDPOINT: &str =
    "https://github.com/2tsoftwareapp/slack-lite/releases/latest/download/latest.json";
const RELEASES_API_URL: &str =
    "https://api.github.com/repos/2tsoftwareapp/slack-lite/releases/latest";
const RELEASES_FALLBACK_URL: &str = "https://github.com/2tsoftwareapp/slack-lite/releases";

#[derive(Debug, Deserialize)]
struct GithubAsset {
    browser_download_url: String,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    html_url: String,
    body: Option<String>,
    published_at: Option<String>,
    #[serde(default)]
    assets: Vec<GithubAsset>,
}

fn updater_pubkey() -> Option<&'static str> {
    option_env!("SLACKLITE_UPDATER_PUBKEY")
        .map(str::trim)
        .filter(|k| !k.is_empty())
}

fn parse_semver(raw: &str) -> Option<(u64, u64, u64)> {
    let clean = raw.trim().trim_start_matches(['v', 'V']);
    let core = clean.split('-').next()?;
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some((major, minor, patch))
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    match (parse_semver(current), parse_semver(latest)) {
        (Some(c), Some(l)) => l > c,
        _ => false,
    }
}

pub fn compute_progress_percent(downloaded: u64, total: Option<u64>) -> Option<u8> {
    let t = total.filter(|&v| v > 0)?;
    Some(((downloaded.saturating_mul(100)) / t).min(100) as u8)
}

fn build_updater(app: &AppHandle, pubkey: &str) -> AppResult<tauri_plugin_updater::Updater> {
    let endpoint = Url::parse(UPDATER_ENDPOINT)
        .map_err(|e| AppError::Internal(format!("Invalid updater endpoint: {e}")))?;
    app.updater_builder()
        .pubkey(pubkey.to_string())
        .endpoints(vec![endpoint])
        .map_err(|e| AppError::Internal(format!("Failed to configure updater endpoints: {e}")))?
        .build()
        .map_err(|e| AppError::Internal(format!("Failed to initialize updater: {e}")))
}

#[tauri::command]
pub async fn check_for_updates(app: AppHandle) -> AppResult<UpdateCheckResult> {
    let current = env!("CARGO_PKG_VERSION").to_string();

    // Use official signed tauri-plugin-updater when release pubkey is embedded.
    if let Some(pubkey) = updater_pubkey() {
        let updater = build_updater(&app, pubkey)?;
        return match updater.check().await {
            Ok(Some(update)) => Ok(UpdateCheckResult {
                current_version: current,
                latest_version: update.version.clone(),
                update_available: true,
                release_notes: update.body.clone().filter(|b| !b.trim().is_empty()),
                release_url: RELEASES_FALLBACK_URL.to_string(),
                download_url: Some(update.download_url.to_string()),
                published_at: update.date.map(|d| d.to_string()),
            }),
            Ok(None) => Ok(UpdateCheckResult {
                current_version: current.clone(),
                latest_version: current,
                update_available: false,
                release_notes: None,
                release_url: RELEASES_FALLBACK_URL.to_string(),
                download_url: None,
                published_at: None,
            }),
            Err(e) => Err(AppError::Network(format!("Updater check failed: {e}"))),
        };
    }

    // Fallback metadata check for unsigned local dev builds.
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(12))
        .user_agent(format!("SlackLite/{current}"))
        .build()
        .map_err(|e| AppError::Internal(format!("Failed to build HTTP client: {e}")))?;

    let resp = client
        .get(RELEASES_API_URL)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| AppError::Network(format!("Update check failed: {e}")))?;

    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(UpdateCheckResult {
            current_version: current.clone(),
            latest_version: current,
            update_available: false,
            release_notes: None,
            release_url: RELEASES_FALLBACK_URL.to_string(),
            download_url: None,
            published_at: None,
        });
    }
    if !resp.status().is_success() {
        return Err(AppError::Network(format!(
            "Update server returned HTTP {}",
            resp.status()
        )));
    }

    let release: GithubRelease = resp
        .json()
        .await
        .map_err(|e| AppError::Internal(format!("Invalid release metadata: {e}")))?;
    let latest = release.tag_name.trim_start_matches(['v', 'V']).to_string();

    Ok(UpdateCheckResult {
        update_available: is_newer_version(&current, &latest),
        current_version: current,
        latest_version: latest,
        release_notes: release.body.filter(|b| !b.trim().is_empty()),
        release_url: release.html_url,
        download_url: release
            .assets
            .first()
            .map(|a| a.browser_download_url.clone()),
        published_at: release.published_at,
    })
}

/// Downloads the signed update in-app, installs it, and restarts Slack Lite automatically.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> AppResult<()> {
    let pubkey = updater_pubkey().ok_or_else(|| {
        AppError::Internal(
            "In-app auto-update requires a signed release build (SLACKLITE_UPDATER_PUBKEY not set in dev)."
                .into(),
        )
    })?;

    let updater = build_updater(&app, pubkey)?;
    let Some(update) = updater
        .check()
        .await
        .map_err(|e| AppError::Network(format!("Update check failed: {e}")))?
    else {
        return Err(AppError::Internal(
            "No newer signed update is available.".into(),
        ));
    };

    let downloaded = Arc::new(AtomicU64::new(0));
    let app_progress = app.clone();
    let downloaded_progress = Arc::clone(&downloaded);
    let app_finish = app.clone();

    update
        .download_and_install(
            move |chunk_len, content_length| {
                let next = downloaded_progress.fetch_add(chunk_len as u64, Ordering::Relaxed)
                    + chunk_len as u64;
                let _ = app_progress.emit(
                    "slack:update-progress",
                    UpdateProgressEvent {
                        status: "downloading".into(),
                        downloaded: next,
                        total: content_length,
                        percent: compute_progress_percent(next, content_length),
                    },
                );
            },
            move || {
                let _ = app_finish.emit(
                    "slack:update-progress",
                    UpdateProgressEvent {
                        status: "installing".into(),
                        downloaded: 0,
                        total: None,
                        percent: Some(100),
                    },
                );
            },
        )
        .await
        .map_err(|e| AppError::Internal(format!("Update download/install failed: {e}")))?;

    let _ = app.emit(
        "slack:update-progress",
        UpdateProgressEvent {
            status: "restarting".into(),
            downloaded: 0,
            total: None,
            percent: Some(100),
        },
    );
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_versions_and_computes_progress_percent() {
        assert!(is_newer_version("0.1.0", "v0.2.0"));
        assert!(is_newer_version("0.1.0", "0.1.1"));
        assert!(!is_newer_version("0.2.0", "v0.2.0"));
        assert!(!is_newer_version("1.0.0", "0.9.9"));

        assert_eq!(compute_progress_percent(50, Some(200)), Some(25));
        assert_eq!(compute_progress_percent(250, Some(200)), Some(100));
        assert_eq!(compute_progress_percent(50, Some(0)), None);
        assert_eq!(compute_progress_percent(50, None), None);
    }
}
