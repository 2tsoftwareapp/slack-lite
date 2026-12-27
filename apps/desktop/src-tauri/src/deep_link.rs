use std::sync::{Mutex, OnceLock};

use url::Url;

use crate::error::{AppError, AppResult};
use crate::models::DeepLinkTarget;

static PENDING_DEEP_LINK: OnceLock<Mutex<Option<DeepLinkTarget>>> = OnceLock::new();

fn pending_slot() -> &'static Mutex<Option<DeepLinkTarget>> {
    PENDING_DEEP_LINK.get_or_init(|| Mutex::new(None))
}

pub fn store_pending_deep_link(target: DeepLinkTarget) {
    if let Ok(mut guard) = pending_slot().lock() {
        *guard = Some(target);
    }
}

pub fn take_pending() -> Option<DeepLinkTarget> {
    pending_slot().lock().ok().and_then(|mut g| g.take())
}

fn parse_p_timestamp(segment: &str) -> Option<String> {
    let digits = segment.strip_prefix('p')?;
    if digits.len() < 10 || !digits.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let split = digits.len().saturating_sub(6);
    Some(format!("{}.{}", &digits[..split], &digits[split..]))
}

/// Parses `slack://`, `slacklite://`, and `https://*.slack.com/archives/...` deep links.
pub fn parse_deep_link(raw: &str) -> Option<DeepLinkTarget> {
    let trimmed = raw.trim();
    let parsed = Url::parse(trimmed).ok()?;
    let scheme = parsed.scheme().to_ascii_lowercase();

    if scheme == "slack" || scheme == "slacklite" {
        let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
        let query = |k: &str| {
            parsed
                .query_pairs()
                .find(|(qk, _)| qk.eq_ignore_ascii_case(k))
                .map(|(_, v)| v.into_owned())
                .filter(|v| !v.is_empty())
        };
        let team = query("team");
        let id = query("id");
        let ts = query("message").or_else(|| query("ts"));
        let thread_ts = query("thread_ts");

        return match host.as_str() {
            "channel" => Some(DeepLinkTarget {
                workspace_id: team,
                channel_id: id,
                user_id: None,
                ts,
                thread_ts,
                raw_url: trimmed.to_string(),
            }),
            "user" => Some(DeepLinkTarget {
                workspace_id: team,
                channel_id: None,
                user_id: id,
                ts: None,
                thread_ts: None,
                raw_url: trimmed.to_string(),
            }),
            "open" => Some(DeepLinkTarget {
                workspace_id: team,
                channel_id: id,
                user_id: None,
                ts,
                thread_ts,
                raw_url: trimmed.to_string(),
            }),
            _ => None,
        };
    }

    if (scheme == "https" || scheme == "http")
        && parsed
            .host_str()
            .map(|h| {
                h.eq_ignore_ascii_case("slack.com")
                    || h.to_ascii_lowercase().ends_with(".slack.com")
            })
            .unwrap_or(false)
    {
        let segs: Vec<&str> = parsed.path_segments()?.filter(|s| !s.is_empty()).collect();
        if segs.first().copied() == Some("archives") && segs.len() >= 2 {
            let channel_id = Some(segs[1].to_string());
            let ts = segs.get(2).and_then(|s| parse_p_timestamp(s));
            let thread_ts = parsed
                .query_pairs()
                .find(|(k, _)| k == "thread_ts")
                .map(|(_, v)| v.into_owned())
                .filter(|v| !v.is_empty());
            return Some(DeepLinkTarget {
                workspace_id: None,
                channel_id,
                user_id: None,
                ts,
                thread_ts,
                raw_url: trimmed.to_string(),
            });
        }
    }

    None
}

/// Scans process startup arguments for a `slack://` or `slacklite://` deep link.
pub fn extract_deep_link_from_args<I, S>(args: I) -> Option<DeepLinkTarget>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    args.into_iter().find_map(|arg| {
        let s = arg.as_ref();
        if s.starts_with("slack://") || s.starts_with("slacklite://") {
            parse_deep_link(s)
        } else {
            None
        }
    })
}

#[tauri::command]
pub async fn take_pending_deep_link() -> AppResult<Option<DeepLinkTarget>> {
    Ok(take_pending())
}

#[tauri::command]
pub async fn parse_deep_link_url(url: String) -> AppResult<DeepLinkTarget> {
    parse_deep_link(&url).ok_or_else(|| AppError::Internal("Unsupported Slack link format.".into()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_slack_protocol_and_archive_urls() {
        let ch = parse_deep_link(
            "slack://channel?team=T_UAT&id=C_ALPHA&message=1700000100.000100&thread_ts=1700000000.000000",
        )
        .unwrap();
        assert_eq!(ch.workspace_id.as_deref(), Some("T_UAT"));
        assert_eq!(ch.channel_id.as_deref(), Some("C_ALPHA"));
        assert_eq!(ch.ts.as_deref(), Some("1700000100.000100"));
        assert_eq!(ch.thread_ts.as_deref(), Some("1700000000.000000"));

        let user = parse_deep_link("slack://user?team=T_UAT&id=U_BOB").unwrap();
        assert_eq!(user.user_id.as_deref(), Some("U_BOB"));

        let web = parse_deep_link(
            "https://acme.slack.com/archives/C_ZEBRA/p1700000200000500?thread_ts=1700000100.000000",
        )
        .unwrap();
        assert_eq!(web.channel_id.as_deref(), Some("C_ZEBRA"));
        assert_eq!(web.ts.as_deref(), Some("1700000200.000500"));
        assert_eq!(web.thread_ts.as_deref(), Some("1700000100.000000"));

        assert!(parse_deep_link("https://example.com/not-slack").is_none());
    }
}
