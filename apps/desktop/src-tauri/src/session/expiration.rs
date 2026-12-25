use chrono::Utc;

/// Chromium stores cookie expiry in microseconds since 1601-01-01 UTC.
const WEBKIT_EPOCH_OFFSET_SECS: i64 = 11_644_473_600;

pub fn webkit_micros_to_unix_secs(expires_utc: i64) -> Option<i64> {
    if expires_utc <= 0 {
        return None;
    }
    let unix_secs = (expires_utc / 1_000_000) - WEBKIT_EPOCH_OFFSET_SECS;
    if unix_secs > 0 {
        Some(unix_secs)
    } else {
        None
    }
}

pub fn is_expired_unix_secs(expires_at: Option<i64>) -> bool {
    match expires_at {
        Some(ts) => ts <= Utc::now().timestamp(),
        None => false,
    }
}

pub fn is_slack_auth_error(code: &str) -> bool {
    matches!(
        code,
        "invalid_auth"
            | "not_authed"
            | "token_revoked"
            | "token_expired"
            | "account_inactive"
            | "org_login_required"
            | "dbsc_cookie_invalid"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_chromium_webkit_timestamp() {
        // 2027-01-01T00:00:00Z => 1798761600 unix secs
        let webkit = (1_798_761_600 + WEBKIT_EPOCH_OFFSET_SECS) * 1_000_000;
        assert_eq!(webkit_micros_to_unix_secs(webkit), Some(1_798_761_600));
        assert_eq!(webkit_micros_to_unix_secs(0), None);
    }

    #[test]
    fn recognizes_slack_auth_error_codes() {
        assert!(is_slack_auth_error("invalid_auth"));
        assert!(is_slack_auth_error("token_expired"));
        assert!(!is_slack_auth_error("channel_not_found"));
    }
}
