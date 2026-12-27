use std::path::Path;
use std::sync::OnceLock;
use std::time::Duration;

use base64::Engine;
use reqwest::header::{ACCEPT, AUTHORIZATION, CONTENT_TYPE, COOKIE, LOCATION, USER_AGENT};
use reqwest::redirect::Policy;
use tokio::fs;
use url::Url;

use crate::error::{AppError, AppResult};
use crate::models::{DownloadedFile, FilePreviewData};
use crate::slack::client::SlackApiClient;

const MAX_PREVIEW_BYTES: usize = 25 * 1024 * 1024;
static SHARED_DOWNLOAD_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn shared_download_client() -> AppResult<reqwest::Client> {
    if let Some(client) = SHARED_DOWNLOAD_CLIENT.get() {
        return Ok(client.clone());
    }
    let built = reqwest::Client::builder()
        .redirect(Policy::none())
        .timeout(Duration::from_secs(60))
        .pool_max_idle_per_host(2)
        .pool_idle_timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| AppError::Network(format!("Download client init failed: {e}")))?;
    Ok(SHARED_DOWNLOAD_CLIENT.get_or_init(|| built).clone())
}

pub fn is_slack_host_url(url: &Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    let lower = host.to_ascii_lowercase();
    lower == "slack.com" || lower.ends_with(".slack.com")
}

/// Validates Slack RTM WebSocket URLs (`wss://*.slack.com` or `wss://*.slack-msgs.com`).
pub fn is_slack_wss_url(url: &Url) -> bool {
    if url.scheme() != "wss" {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    let lower = host.to_ascii_lowercase();
    lower == "slack.com"
        || lower.ends_with(".slack.com")
        || lower == "slack-msgs.com"
        || lower.ends_with(".slack-msgs.com")
}

impl SlackApiClient {
    async fn fetch_slack_file_bytes(
        &self,
        file_url: &str,
        max_bytes: Option<usize>,
    ) -> AppResult<(Vec<u8>, Option<String>, String)> {
        let mut target =
            Url::parse(file_url).map_err(|_| AppError::Internal("Invalid file URL".to_string()))?;

        let http = shared_download_client()?;

        let mut redirects = 0u8;
        let response = loop {
            if !is_slack_host_url(&target) {
                return Err(AppError::Internal(
                    "Refused to send Slack cookies to a non-Slack host.".to_string(),
                ));
            }
            let mut req = http
                .get(target.clone())
                .header(USER_AGENT, self.user_agent())
                .header(ACCEPT, "*/*");
            if !self.token_str().is_empty() {
                req = req.header(AUTHORIZATION, format!("Bearer {}", self.token_str()));
            }
            if !self.cookie_header().is_empty() {
                req = req.header(COOKIE, self.cookie_header());
            }

            let resp = req
                .send()
                .await
                .map_err(|e| AppError::Network(format!("File download failed: {e}")))?;

            let status = resp.status().as_u16();
            if matches!(status, 301 | 302 | 303 | 307 | 308) {
                if redirects >= 5 {
                    return Err(AppError::Network(
                        "Slack file download redirected too many times.".to_string(),
                    ));
                }
                let loc = resp
                    .headers()
                    .get(LOCATION)
                    .and_then(|v| v.to_str().ok())
                    .ok_or_else(|| AppError::Network("Missing redirect Location header".into()))?;
                target = target
                    .join(loc)
                    .map_err(|_| AppError::Internal("Invalid redirect URL".into()))?;
                redirects += 1;
                continue;
            }
            break resp;
        };

        if !response.status().is_success() {
            return Err(AppError::Network(format!(
                "Slack file download failed with HTTP {}",
                response.status().as_u16()
            )));
        }

        if let (Some(limit), Some(len)) = (max_bytes, response.content_length()) {
            if len as usize > limit {
                return Err(AppError::Internal(format!(
                    "File is too large for inline preview ({:.1} MB, limit {:.0} MB). Download it instead.",
                    len as f64 / (1024.0 * 1024.0),
                    limit as f64 / (1024.0 * 1024.0)
                )));
            }
        }

        let content_type = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .map(str::to_string);

        let bytes = response
            .bytes()
            .await
            .map_err(|e| AppError::Network(format!("Failed reading file bytes: {e}")))?;

        if let Some(limit) = max_bytes {
            if bytes.len() > limit {
                return Err(AppError::Internal(format!(
                    "File is too large for inline preview ({:.1} MB, limit {:.0} MB). Download it instead.",
                    bytes.len() as f64 / (1024.0 * 1024.0),
                    limit as f64 / (1024.0 * 1024.0)
                )));
            }
        }

        Ok((bytes.to_vec(), content_type, target.to_string()))
    }

    /// Downloads a Slack-hosted file while strictly validating every redirect stays on
    /// `https://*.slack.com` (matching 2tsoftwareapp/slack-cli's redirect guard).
    pub async fn download_file(
        &self,
        file_url: &str,
        destination_path: &Path,
    ) -> AppResult<DownloadedFile> {
        let (bytes, _content_type, final_url) = self.fetch_slack_file_bytes(file_url, None).await?;

        if let Some(parent) = destination_path.parent() {
            fs::create_dir_all(parent)
                .await
                .map_err(|e| AppError::Internal(format!("Failed to create download dir: {e}")))?;
        }

        let mut part_os = destination_path.as_os_str().to_os_string();
        part_os.push(".part");
        let part_path = std::path::PathBuf::from(part_os);
        fs::write(&part_path, &bytes)
            .await
            .map_err(|e| AppError::Internal(format!("Failed writing file: {e}")))?;
        fs::rename(&part_path, destination_path)
            .await
            .map_err(|e| AppError::Internal(format!("Failed finalizing downloaded file: {e}")))?;

        Ok(DownloadedFile {
            path: destination_path.to_string_lossy().to_string(),
            bytes: bytes.len() as u64,
            url: final_url,
        })
    }

    /// Fetches authenticated Slack text content (e.g., Canvas HTML/Markdown) from `*.slack.com`.
    pub async fn fetch_slack_text(&self, file_url: &str, max_bytes: usize) -> AppResult<String> {
        let (bytes, _content_type, _final_url) = self
            .fetch_slack_file_bytes(file_url, Some(max_bytes))
            .await?;
        Ok(String::from_utf8_lossy(&bytes).into_owned())
    }

    /// Fetches authenticated Slack file bytes in memory (capped at 25 MB) for in-app preview.
    pub async fn fetch_file_preview(&self, file_url: &str) -> AppResult<FilePreviewData> {
        let (bytes, content_type, _final_url) = self
            .fetch_slack_file_bytes(file_url, Some(MAX_PREVIEW_BYTES))
            .await?;
        let size = bytes.len() as u64;
        let bytes_base64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
        Ok(FilePreviewData {
            bytes_base64,
            content_type,
            size,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_slack_host_urls_strictly() {
        assert!(is_slack_host_url(
            &Url::parse("https://files.slack.com/files-pri/T1/a.png").unwrap()
        ));
        assert!(is_slack_host_url(
            &Url::parse("https://slack.com/test").unwrap()
        ));
        assert!(!is_slack_host_url(
            &Url::parse("http://files.slack.com/a.png").unwrap()
        ));
        assert!(!is_slack_host_url(
            &Url::parse("https://evil-slack.com/a.png").unwrap()
        ));
        assert!(is_slack_wss_url(
            &Url::parse("wss://wss-primary.slack.com/link/?ticket=abc").unwrap()
        ));
        assert!(is_slack_wss_url(
            &Url::parse("wss://cerberus-123.lb.slack-msgs.com/websocket/xyz").unwrap()
        ));
        assert!(!is_slack_wss_url(
            &Url::parse("ws://wss-primary.slack.com/link/").unwrap()
        ));
        assert!(!is_slack_wss_url(
            &Url::parse("wss://evil-slack.com/link/").unwrap()
        ));
    }
}
