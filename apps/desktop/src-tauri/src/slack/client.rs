use std::time::Duration;

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, CONTENT_TYPE, COOKIE, RETRY_AFTER, USER_AGENT};
use serde_json::Value;
use tokio::time::sleep;
use zeroize::Zeroizing;

use crate::error::{AppError, AppResult};
use crate::session::expiration::is_slack_auth_error;

pub const DEFAULT_USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) \
    AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

const SLACK_API_BASE: &str = "https://slack.com/api";
const MAX_RATE_RETRIES: u32 = 3;

pub struct SlackApiClient {
    http: reqwest::Client,
    token: Zeroizing<String>,
    cookie_header: Zeroizing<String>,
    user_agent: String,
    base_url: String,
}

impl SlackApiClient {
    pub fn new(token: String, cookie_header: String, user_agent: String) -> AppResult<Self> {
        if token.trim().is_empty() {
            return Err(AppError::SessionExpired("missing_token".to_string()));
        }
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .map_err(|e| AppError::Network(format!("Failed to build HTTP client: {e}")))?;

        Ok(Self {
            http,
            token: Zeroizing::new(token),
            cookie_header: Zeroizing::new(cookie_header),
            user_agent: if user_agent.is_empty() {
                DEFAULT_USER_AGENT.to_string()
            } else {
                user_agent
            },
            base_url: SLACK_API_BASE.to_string(),
        })
    }

    pub fn cookie_header(&self) -> &str {
        &self.cookie_header
    }

    pub fn user_agent(&self) -> &str {
        &self.user_agent
    }

    fn build_headers(&self) -> AppResult<HeaderMap> {
        let mut headers = HeaderMap::new();
        headers.insert(
            CONTENT_TYPE,
            HeaderValue::from_static("application/x-www-form-urlencoded; charset=utf-8"),
        );
        headers.insert(ACCEPT, HeaderValue::from_static("application/json"));
        headers.insert(
            USER_AGENT,
            HeaderValue::from_str(&self.user_agent)
                .unwrap_or_else(|_| HeaderValue::from_static(DEFAULT_USER_AGENT)),
        );
        if !self.cookie_header.is_empty() {
            headers.insert(
                COOKIE,
                HeaderValue::from_str(&self.cookie_header)
                    .map_err(|_| AppError::Internal("Invalid cookie header".into()))?,
            );
        }
        Ok(headers)
    }

    pub async fn call(&self, method: &str, params: &[(&str, String)]) -> AppResult<Value> {
        if !is_valid_method_name(method) {
            return Err(AppError::Internal(format!("Invalid Slack API method: {method}")));
        }

        let url = format!("{}/{}", self.base_url, method);
        let mut form_pairs: Vec<(&str, &str)> = Vec::with_capacity(params.len() + 1);
        for (k, v) in params {
            form_pairs.push((k, v.as_str()));
        }
        form_pairs.push(("token", self.token.as_str()));

        let mut attempt: u32 = 0;
        loop {
            let headers = self.build_headers()?;
            let response = self
                .http
                .post(&url)
                .headers(headers)
                .form(&form_pairs)
                .send()
                .await
                .map_err(|e| AppError::Network(format!("Slack API {method} failed: {e}")))?;

            let status = response.status();
            let retry_after_secs = response
                .headers()
                .get(RETRY_AFTER)
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.trim().parse::<u64>().ok());

            if status.as_u16() == 429 {
                if attempt >= MAX_RATE_RETRIES {
                    return Err(AppError::RateLimited {
                        retry_after_secs: retry_after_secs.unwrap_or(5),
                    });
                }
                let wait_secs = retry_after_secs.unwrap_or((attempt + 1) as u64).min(60);
                sleep(Duration::from_secs(wait_secs)).await;
                attempt += 1;
                continue;
            }

            let body_text = response
                .text()
                .await
                .map_err(|e| AppError::Network(format!("Failed reading Slack response: {e}")))?;

            let data: Value = serde_json::from_str(&body_text).map_err(|_| AppError::SlackApi {
                method: method.to_string(),
                code: format!("http_{}", status.as_u16()),
                hint: None,
            })?;

            if !status.is_success() {
                let err_code = data
                    .get("error")
                    .and_then(Value::as_str)
                    .map(str::to_string)
                    .unwrap_or_else(|| format!("http_{}", status.as_u16()));
                return Err(classify_slack_error(method, &err_code));
            }

            if data.get("ok").and_then(Value::as_bool) == Some(false) {
                let err_code = data
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("unknown_error");
                if err_code == "ratelimited" && attempt < MAX_RATE_RETRIES {
                    let wait_secs = retry_after_secs.unwrap_or((attempt + 1) as u64).min(60);
                    sleep(Duration::from_secs(wait_secs)).await;
                    attempt += 1;
                    continue;
                }
                return Err(classify_slack_error(method, err_code));
            }

            return Ok(data);
        }
    }
}

fn is_valid_method_name(method: &str) -> bool {
    !method.is_empty()
        && method
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'_')
}

fn classify_slack_error(method: &str, code: &str) -> AppError {
    if code == "dbsc_cookie_invalid" {
        return AppError::DbscCookieInvalid;
    }
    if is_slack_auth_error(code) {
        return AppError::SessionExpired(code.to_string());
    }
    let hint = match code {
        "missing_scope" => Some("This token lacks the required scope for that action.".into()),
        "not_in_channel" => Some("Join the channel first before performing this action.".into()),
        "channel_not_found" => Some("Channel not found or you are not a member.".into()),
        "is_archived" => Some("This channel is archived.".into()),
        "cant_update_message" => Some("Only the original author can edit this message.".into()),
        "cant_delete_message" => Some("You cannot delete this message.".into()),
        _ => None,
    };
    AppError::SlackApi {
        method: method.to_string(),
        code: code.to_string(),
        hint,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_method_names() {
        assert!(is_valid_method_name("auth.test"));
        assert!(is_valid_method_name("conversations.history"));
        assert!(!is_valid_method_name("../evil"));
        assert!(!is_valid_method_name(""));
    }

    #[test]
    fn classifies_auth_errors_as_session_expired() {
        let err = classify_slack_error("auth.test", "invalid_auth");
        assert!(matches!(err, AppError::SessionExpired(code) if code == "invalid_auth"));
    }
}
