use std::time::Instant;

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, CONTENT_TYPE, COOKIE, USER_AGENT};
use serde_json::Value;

use crate::error::{AppError, AppResult};
use crate::metrics::NETWORK_TELEMETRY;
use crate::slack::client::{
    classify_slack_error, is_valid_method_name, SlackApiClient, DEFAULT_USER_AGENT,
};

pub struct MultipartFile<'a> {
    pub field_name: &'a str,
    pub file_name: &'a str,
    pub mime_type: &'a str,
    pub bytes: &'a [u8],
}

/// Builds a standard RFC 7578 `multipart/form-data` payload with a deterministic boundary.
pub fn build_multipart_body(
    boundary: &str,
    fields: &[(&str, &str)],
    file: Option<&MultipartFile<'_>>,
) -> Vec<u8> {
    let mut body = Vec::new();
    for (name, value) in fields {
        body.extend_from_slice(format!("--{boundary}\r\n").as_bytes());
        body.extend_from_slice(
            format!("Content-Disposition: form-data; name=\"{name}\"\r\n\r\n").as_bytes(),
        );
        body.extend_from_slice(value.as_bytes());
        body.extend_from_slice(b"\r\n");
    }
    if let Some(f) = file {
        let safe_name = f.file_name.replace(['"', '\r', '\n'], "_");
        body.extend_from_slice(format!("--{boundary}\r\n").as_bytes());
        body.extend_from_slice(
            format!(
                "Content-Disposition: form-data; name=\"{}\"; filename=\"{}\"\r\n",
                f.field_name, safe_name
            )
            .as_bytes(),
        );
        body.extend_from_slice(format!("Content-Type: {}\r\n\r\n", f.mime_type).as_bytes());
        body.extend_from_slice(f.bytes);
        body.extend_from_slice(b"\r\n");
    }
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    body
}

impl SlackApiClient {
    pub async fn call_multipart(
        &self,
        method: &str,
        fields: &[(&str, &str)],
        file: Option<&MultipartFile<'_>>,
    ) -> AppResult<Value> {
        if !is_valid_method_name(method) {
            return Err(AppError::Internal(format!(
                "Invalid Slack API method: {method}"
            )));
        }

        let boundary = format!(
            "----SlackLiteBoundary{:x}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0)
        );
        let mut all_fields: Vec<(&str, &str)> = Vec::with_capacity(fields.len() + 1);
        all_fields.extend_from_slice(fields);
        all_fields.push(("token", self.token_str()));

        let body = build_multipart_body(&boundary, &all_fields, file);
        let sent_bytes = body.len() as u64;

        let mut headers = HeaderMap::new();
        headers.insert(
            CONTENT_TYPE,
            HeaderValue::from_str(&format!("multipart/form-data; boundary={boundary}"))
                .map_err(|_| AppError::Internal("Invalid multipart boundary".into()))?,
        );
        headers.insert(ACCEPT, HeaderValue::from_static("application/json"));
        headers.insert(
            USER_AGENT,
            HeaderValue::from_str(self.user_agent())
                .unwrap_or_else(|_| HeaderValue::from_static(DEFAULT_USER_AGENT)),
        );
        if !self.cookie_header().is_empty() {
            headers.insert(
                COOKIE,
                HeaderValue::from_str(self.cookie_header())
                    .map_err(|_| AppError::Internal("Invalid cookie header".into()))?,
            );
        }

        let url = format!("{}/{}", self.base_url_str(), method);
        let _in_flight = NETWORK_TELEMETRY.begin_request();
        let started = Instant::now();

        let response = match self
            .http_client()
            .post(&url)
            .headers(headers)
            .body(body)
            .send()
            .await
        {
            Ok(resp) => resp,
            Err(e) => {
                NETWORK_TELEMETRY
                    .record_failure(sent_bytes, started.elapsed().as_millis() as u64);
                return Err(AppError::Network(format!("Slack API {method} failed: {e}")));
            }
        };

        let status = response.status();
        let body_text = match response.text().await {
            Ok(t) => t,
            Err(e) => {
                NETWORK_TELEMETRY
                    .record_failure(sent_bytes, started.elapsed().as_millis() as u64);
                return Err(AppError::Network(format!(
                    "Failed reading Slack response: {e}"
                )));
            }
        };
        let latency_ms = started.elapsed().as_millis() as u64;
        let received_bytes = body_text.len() as u64;

        let data: Value = serde_json::from_str(&body_text).map_err(|_| {
            NETWORK_TELEMETRY.record_failure(sent_bytes, latency_ms);
            AppError::SlackApi {
                method: method.to_string(),
                code: format!("http_{}", status.as_u16()),
                hint: None,
            }
        })?;

        if !status.is_success() || data.get("ok").and_then(Value::as_bool) == Some(false) {
            NETWORK_TELEMETRY.record_failure(sent_bytes, latency_ms);
            let err_code = data
                .get("error")
                .and_then(Value::as_str)
                .unwrap_or("unknown_error");
            return Err(classify_slack_error(method, err_code));
        }

        NETWORK_TELEMETRY.record_success(sent_bytes, received_bytes, latency_ms);
        Ok(data)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_valid_rfc7578_multipart_payload() {
        let file = MultipartFile {
            field_name: "image",
            file_name: "party.png",
            mime_type: "image/png",
            bytes: b"\x89PNG",
        };
        let bytes = build_multipart_body(
            "TESTBOUNDARY",
            &[("mode", "data"), ("name", "party")],
            Some(&file),
        );
        let text = String::from_utf8_lossy(&bytes);
        assert!(text.contains("--TESTBOUNDARY\r\nContent-Disposition: form-data; name=\"mode\"\r\n\r\ndata\r\n"));
        assert!(text.contains("filename=\"party.png\"\r\nContent-Type: image/png\r\n\r\n"));
        assert!(text.ends_with("--TESTBOUNDARY--\r\n"));
    }
}
