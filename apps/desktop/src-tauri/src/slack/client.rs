use std::sync::OnceLock;
use std::time::{Duration, Instant};

use reqwest::header::{
    HeaderMap, HeaderValue, ACCEPT, CONTENT_TYPE, COOKIE, RETRY_AFTER, USER_AGENT,
};
use serde_json::Value;
use tokio::time::sleep;
use zeroize::Zeroizing;

use crate::error::{AppError, AppResult};
use crate::metrics::NETWORK_TELEMETRY;
use crate::session::expiration::is_slack_auth_error;

pub const DEFAULT_USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) \
    AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

const SLACK_API_BASE: &str = "https://slack.com/api";
const MAX_RATE_RETRIES: u32 = 3;

static SHARED_HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn shared_http_client() -> AppResult<reqwest::Client> {
    if let Some(client) = SHARED_HTTP_CLIENT.get() {
        return Ok(client.clone());
    }
    let built = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .pool_max_idle_per_host(2)
        .pool_idle_timeout(Duration::from_secs(45))
        .build()
        .map_err(|e| AppError::Network(format!("Failed to build HTTP client: {e}")))?;
    Ok(SHARED_HTTP_CLIENT.get_or_init(|| built).clone())
}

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
        let http = shared_http_client()?;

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

    pub(super) fn http_client(&self) -> &reqwest::Client {
        &self.http
    }

    pub(super) fn token_str(&self) -> &str {
        self.token.as_str()
    }

    pub(super) fn base_url_str(&self) -> &str {
        self.base_url.as_str()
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
            return Err(AppError::Internal(format!(
                "Invalid Slack API method: {method}"
            )));
        }

        let url = format!("{}/{}", self.base_url, method);
        let mut form_pairs: Vec<(&str, &str)> = Vec::with_capacity(params.len() + 1);
        for (k, v) in params {
            form_pairs.push((k, v.as_str()));
        }
        form_pairs.push(("token", self.token.as_str()));

        let approx_sent_bytes: u64 = form_pairs
            .iter()
            .map(|(k, v)| (k.len() + v.len() + 2) as u64)
            .sum();

        let mut attempt: u32 = 0;
        loop {
            let headers = self.build_headers()?;
            let _in_flight = NETWORK_TELEMETRY.begin_request();
            let started = Instant::now();
            let response = match self
                .http
                .post(&url)
                .headers(headers)
                .form(&form_pairs)
                .send()
                .await
            {
                Ok(resp) => resp,
                Err(e) => {
                    NETWORK_TELEMETRY
                        .record_failure(approx_sent_bytes, started.elapsed().as_millis() as u64);
                    return Err(AppError::Network(format!("Slack API {method} failed: {e}")));
                }
            };

            let status = response.status();
            let retry_after_secs = response
                .headers()
                .get(RETRY_AFTER)
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.trim().parse::<u64>().ok());

            if status.as_u16() == 429 {
                NETWORK_TELEMETRY.record_rate_limit();
                if attempt >= MAX_RATE_RETRIES {
                    NETWORK_TELEMETRY
                        .record_failure(approx_sent_bytes, started.elapsed().as_millis() as u64);
                    return Err(AppError::RateLimited {
                        retry_after_secs: retry_after_secs.unwrap_or(5),
                    });
                }
                let wait_secs = retry_after_secs.unwrap_or((attempt + 1) as u64).min(60);
                drop(_in_flight);
                sleep(Duration::from_secs(wait_secs)).await;
                attempt += 1;
                continue;
            }

            let body_text = match response.text().await {
                Ok(text) => text,
                Err(e) => {
                    NETWORK_TELEMETRY
                        .record_failure(approx_sent_bytes, started.elapsed().as_millis() as u64);
                    return Err(AppError::Network(format!(
                        "Failed reading Slack response: {e}"
                    )));
                }
            };
            let latency_ms = started.elapsed().as_millis() as u64;
            let received_bytes = body_text.len() as u64;

            let data: Value = match serde_json::from_str(&body_text) {
                Ok(v) => v,
                Err(_) => {
                    NETWORK_TELEMETRY.record_failure(approx_sent_bytes, latency_ms);
                    return Err(AppError::SlackApi {
                        method: method.to_string(),
                        code: format!("http_{}", status.as_u16()),
                        hint: None,
                    });
                }
            };

            if !status.is_success() {
                NETWORK_TELEMETRY.record_failure(approx_sent_bytes, latency_ms);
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
                    NETWORK_TELEMETRY.record_rate_limit();
                    let wait_secs = retry_after_secs.unwrap_or((attempt + 1) as u64).min(60);
                    drop(_in_flight);
                    sleep(Duration::from_secs(wait_secs)).await;
                    attempt += 1;
                    continue;
                }
                NETWORK_TELEMETRY.record_failure(approx_sent_bytes, latency_ms);
                return Err(classify_slack_error(method, err_code));
            }

            NETWORK_TELEMETRY.record_success(approx_sent_bytes, received_bytes, latency_ms);
            return Ok(data);
        }
    }
}

pub(super) fn is_valid_method_name(method: &str) -> bool {
    !method.is_empty()
        && method
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'_')
}

pub(super) fn classify_slack_error(method: &str, code: &str) -> AppError {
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
