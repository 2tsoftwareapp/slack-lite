use std::path::Path;
use std::time::Duration;

use reqwest::header::{ACCEPT, COOKIE, LOCATION, USER_AGENT};
use reqwest::redirect::Policy;
use tokio::fs;
use url::Url;

use crate::error::{AppError, AppResult};
use crate::models::DownloadedFile;
use crate::slack::client::SlackApiClient;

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

impl SlackApiClient {
    /// Downloads a Slack-hosted file while strictly validating every redirect stays on
    /// `https://*.slack.com` (matching 2tsoftwareapp/slack-cli's redirect guard).
    pub async fn download_file(
        &self,
        file_url: &str,
        destination_path: &Path,
    ) -> AppResult<DownloadedFile> {
        let mut target = Url::parse(file_url)
            .map_err(|_| AppError::Internal("Invalid file URL".to_string()))?;

        let http = reqwest::Client::builder()
            .redirect(Policy::none())
            .timeout(Duration::from_secs(60))
            .build()
            .map_err(|e| AppError::Network(format!("Download client init failed: {e}")))?;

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

        let bytes = response
            .bytes()
            .await
            .map_err(|e| AppError::Network(format!("Failed reading file bytes: {e}")))?;

        if let Some(parent) = destination_path.parent() {
            fs::create_dir_all(parent)
                .await
                .map_err(|e| AppError::Internal(format!("Failed to create download dir: {e}")))?;
        }

        let part_path = destination_path.with_extension("part");
        fs::write(&part_path, &bytes)
            .await
            .map_err(|e| AppError::Internal(format!("Failed writing file: {e}")))?;
        fs::rename(&part_path, destination_path)
            .await
            .map_err(|e| AppError::Internal(format!("Failed finalizing downloaded file: {e}")))?;

        Ok(DownloadedFile {
            path: destination_path.to_string_lossy().to_string(),
            bytes: bytes.len() as u64,
            url: target.to_string(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_slack_host_urls_strictly() {
        assert!(is_slack_host_url(&Url::parse("https://files.slack.com/files-pri/T1/a.png").unwrap()));
        assert!(is_slack_host_url(&Url::parse("https://slack.com/test").unwrap()));
        assert!(!is_slack_host_url(&Url::parse("http://files.slack.com/a.png").unwrap()));
        assert!(!is_slack_host_url(&Url::parse("https://evil-slack.com/a.png").unwrap()));
    }
}
