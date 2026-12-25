use std::collections::HashSet;
use std::fs;
use std::path::Path;
use std::time::Duration;

use regex::Regex;
use reqwest::header::{HeaderMap, HeaderValue, COOKIE, SET_COOKIE, USER_AGENT};
use url::Url;

use crate::error::{AppError, AppResult};
use crate::slack::client::DEFAULT_USER_AGENT;

const SYSTEM_SUBDOMAINS: &[&str] = &[
    "app",
    "api",
    "a",
    "b",
    "c",
    "downloads",
    "edgeapi",
    "files",
    "get",
    "help",
    "my",
    "slack",
    "slack-edge",
    "status",
    "www",
];

const DISCOVERY_ENDPOINTS: &[&str] = &[
    "https://app.slack.com/client",
    "https://app.slack.com/auth?app=client",
    "https://slack.com/your-workspaces",
    "https://slack.com/signin",
    "https://slack.com/ssb/redirect",
];

#[derive(Default)]
pub struct DiscoveryHints {
    pub tokens: Vec<String>,
    pub team_ids: Vec<String>,
    pub domains: Vec<String>,
    pub refreshed_cookies: Vec<(String, String)>,
}

impl DiscoveryHints {
    pub fn extend(&mut self, other: DiscoveryHints) {
        extend_unique(&mut self.tokens, other.tokens);
        extend_unique(&mut self.team_ids, other.team_ids);
        extend_unique(&mut self.domains, other.domains);
        self.refreshed_cookies.extend(other.refreshed_cookies);
    }
}

fn extend_unique(target: &mut Vec<String>, incoming: Vec<String>) {
    let mut seen: HashSet<String> = target.iter().cloned().collect();
    for item in incoming {
        if seen.insert(item.clone()) {
            target.push(item);
        }
    }
}

/// Safely copies Chromium's `Local Storage/leveldb` files into a temp dir and extracts
/// Slack `xoxc-` tokens, team IDs, and workspace subdomains (`localConfig_v2`).
pub fn scan_chromium_local_storage(profile_path: &Path) -> DiscoveryHints {
    let leveldb_dir = profile_path.join("Local Storage").join("leveldb");
    if !leveldb_dir.is_dir() {
        return DiscoveryHints::default();
    }

    let Ok(temp_dir) = tempfile::Builder::new().prefix("slacklite-ls-").tempdir() else {
        return DiscoveryHints::default();
    };

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(temp_dir.path(), fs::Permissions::from_mode(0o700));
    }

    let mut hints = DiscoveryHints::default();
    let Ok(entries) = fs::read_dir(&leveldb_dir) else {
        return hints;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
        if !matches!(ext, "ldb" | "log") {
            continue;
        }
        if fs::metadata(&path)
            .map(|m| m.len() > 32 * 1024 * 1024)
            .unwrap_or(true)
        {
            continue;
        }
        let dest = temp_dir.path().join(entry.file_name());
        if fs::copy(&path, &dest).is_err() {
            continue;
        }
        if let Ok(bytes) = fs::read(&dest) {
            let text = String::from_utf8_lossy(&bytes);
            if text.contains("slack.com")
                || text.contains("xoxc-")
                || text.contains("localConfig_v2")
            {
                hints.extend(extract_hints_from_text(&text));
            }
        }
    }

    hints
}

fn build_discovery_client(cookie_header: &str) -> AppResult<reqwest::Client> {
    let mut headers = HeaderMap::new();
    headers.insert(
        COOKIE,
        HeaderValue::from_str(cookie_header)
            .map_err(|_| AppError::Internal("Invalid cookie header characters".into()))?,
    );
    headers.insert(USER_AGENT, HeaderValue::from_static(DEFAULT_USER_AGENT));

    reqwest::Client::builder()
        .default_headers(headers)
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| AppError::Network(format!("HTTP client initialization failed: {e}")))
}

/// Queries Slack web discovery endpoints to collect all signed-in workspaces, team IDs,
/// workspace subdomains, and `xoxc-` tokens associated with a `d` cookie.
pub async fn discover_from_slack_web(cookie_header: &str) -> AppResult<DiscoveryHints> {
    let client = build_discovery_client(cookie_header)?;
    let mut combined = DiscoveryHints::default();
    let mut any_response = false;
    let mut last_network_err: Option<String> = None;

    for endpoint in DISCOVERY_ENDPOINTS {
        match client.get(*endpoint).send().await {
            Ok(resp) => {
                any_response = true;
                let final_url = resp.url().to_string();
                let mut page_hints = extract_hints_from_text(&final_url);

                for header_val in resp.headers().get_all(SET_COOKIE) {
                    if let Ok(raw) = header_val.to_str() {
                        if let Some(pair) = raw.split(';').next() {
                            if let Some((name, value)) = pair.split_once('=') {
                                let name = name.trim();
                                let value = value.trim();
                                if !name.is_empty() && !value.is_empty() {
                                    page_hints
                                        .refreshed_cookies
                                        .push((name.to_string(), value.to_string()));
                                }
                            }
                        }
                    }
                }

                if let Ok(body) = resp.text().await {
                    page_hints.extend(extract_hints_from_text(&body));
                }
                combined.extend(page_hints);
            }
            Err(e) => {
                last_network_err = Some(e.to_string());
            }
        }
    }

    if !any_response {
        if let Some(err) = last_network_err {
            return Err(AppError::Network(format!("Could not reach Slack: {err}")));
        }
    }

    Ok(combined)
}

pub async fn fetch_hints_from_url(cookie_header: &str, url: &str) -> DiscoveryHints {
    let Ok(client) = build_discovery_client(cookie_header) else {
        return DiscoveryHints::default();
    };
    let Ok(resp) = client.get(url).send().await else {
        return DiscoveryHints::default();
    };
    let status = resp.status().as_u16();
    let final_url = resp.url().to_string();
    let mut hints = extract_hints_from_text(&final_url);
    if let Ok(body) = resp.text().await {
        hints.extend(extract_hints_from_text(&body));
    }
    tracing::debug!(
        probe_url = url,
        status,
        final_url = %final_url,
        tokens_found = hints.tokens.len(),
        "Slack web token probe completed"
    );
    hints
}

pub fn extract_hints_from_text(raw: &str) -> DiscoveryHints {
    let normalized = raw.replace("\\/", "/");
    let token_re = Regex::new(r"xoxc-[A-Za-z0-9-]+").expect("valid token regex");
    let subdomain_re =
        Regex::new(r"https://([a-zA-Z0-9][a-zA-Z0-9-]{1,62})\.slack\.com").expect("valid url regex");
    let client_team_re = Regex::new(r"/client/(T[A-Z0-9]{8,14})").expect("valid team regex");
    let json_team_re = Regex::new(r#""(?:team_id|id)"\s*:\s*"(T[A-Z0-9]{8,14})""#)
        .expect("valid json team regex");

    let mut hints = DiscoveryHints::default();

    let mut seen_tokens = HashSet::new();
    for m in token_re.find_iter(&normalized) {
        let tok = m.as_str().to_string();
        if seen_tokens.insert(tok.clone()) {
            hints.tokens.push(tok);
        }
    }

    let mut seen_domains = HashSet::new();
    for cap in subdomain_re.captures_iter(&normalized) {
        if let Some(sub) = cap.get(1) {
            let lower = sub.as_str().to_ascii_lowercase();
            if !SYSTEM_SUBDOMAINS.contains(&lower.as_str()) && seen_domains.insert(lower.clone()) {
                hints.domains.push(lower);
            }
        }
    }

    let mut seen_teams = HashSet::new();
    for re in [&client_team_re, &json_team_re] {
        for cap in re.captures_iter(&normalized) {
            if let Some(tid) = cap.get(1) {
                let id = tid.as_str().to_string();
                if seen_teams.insert(id.clone()) {
                    hints.team_ids.push(id);
                }
            }
        }
    }

    hints
}

pub fn extract_slack_subdomain(url_str: &str) -> Option<String> {
    let parsed = Url::parse(url_str).ok()?;
    let host = parsed.host_str()?;
    let first = host.split('.').next()?.to_ascii_lowercase();
    if first.is_empty() || SYSTEM_SUBDOMAINS.contains(&first.as_str()) {
        None
    } else {
        Some(first)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_multiple_workspaces_tokens_and_filters_system_hosts() {
        let sample = r#"
            {"teams":{
                "T01AAAA1111":{"id":"T01AAAA1111","domain":"na21nakamoto","url":"https:\/\/na21nakamoto.slack.com\/","token":"xoxc-111-aaa"},
                "T02BBBB2222":{"id":"T02BBBB2222","domain":"bsnipalet","url":"https:\/\/bsnipalet.slack.com\/","token":"xoxc-222-bbb"},
                "T03CCCC3333":{"id":"T03CCCC3333","domain":"systemidnp","url":"https:\/\/systemidnp.slack.com\/"}
            }}
            <a href="https://vietis-vn.slack.com/ssb/redirect">Launch</a>
            <a href="https://app.slack.com/client/T04DDDD4444">App</a>
            <img src="https://files.slack.com/x.png" />
        "#;

        let hints = extract_hints_from_text(sample);
        assert_eq!(hints.tokens, vec!["xoxc-111-aaa", "xoxc-222-bbb"]);
        assert!(hints.domains.contains(&"na21nakamoto".to_string()));
        assert!(hints.domains.contains(&"bsnipalet".to_string()));
        assert!(hints.domains.contains(&"systemidnp".to_string()));
        assert!(hints.domains.contains(&"vietis-vn".to_string()));
        assert!(!hints.domains.contains(&"app".to_string()));
        assert!(!hints.domains.contains(&"files".to_string()));
        assert!(hints.team_ids.contains(&"T01AAAA1111".to_string()));
        assert!(hints.team_ids.contains(&"T03CCCC3333".to_string()));
        assert!(hints.team_ids.contains(&"T04DDDD4444".to_string()));
    }
}
