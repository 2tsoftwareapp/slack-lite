use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("Explicit user consent is required before reading browser profiles.")]
    ConsentRequired,

    #[error("Browser not found: {0}")]
    BrowserNotFound(String),

    #[error("Browser profile not found: {0}")]
    ProfileNotFound(String),

    #[error("No Slack session found in profile {0}.")]
    NoSlackSession(String),

    #[error("Could not decrypt browser cookies: {0}")]
    CookieDecryptionFailed(String),

    #[error("Browser cookies are protected by OS App-Bound Encryption (v20).")]
    AppBoundEncryption,

    #[error("This browser's Slack session is protected by Device Bound Session Credentials (dbsc_cookie_invalid).")]
    DbscCookieInvalid,

    #[error("Slack session expired or revoked ({0}).")]
    SessionExpired(String),

    #[error("Workspace not found: {0}")]
    WorkspaceNotFound(String),

    #[error("Slack API {method} failed: {code}")]
    SlackApi {
        method: String,
        code: String,
        hint: Option<String>,
    },

    #[error("Slack API rate limited. Retry after {retry_after_secs}s.")]
    RateLimited { retry_after_secs: u64 },

    #[error("Network error: {0}")]
    Network(String),

    #[error("Database error: {0}")]
    Database(String),

    #[error("OS Keychain error: {0}")]
    Keychain(String),

    #[error("Internal error: {0}")]
    Internal(String),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandErrorPayload {
    pub code: &'static str,
    pub message: String,
    pub hint: Option<String>,
    pub fallback_available: bool,
}

impl AppError {
    pub fn to_payload(&self) -> CommandErrorPayload {
        match self {
            AppError::ConsentRequired => CommandErrorPayload {
                code: "consent_required",
                message: self.to_string(),
                hint: Some("Confirm that you want to import your local browser session.".into()),
                fallback_available: false,
            },
            AppError::BrowserNotFound(_) => CommandErrorPayload {
                code: "browser_not_found",
                message: self.to_string(),
                hint: Some("Install Chrome, Edge, Brave, or Chromium, or use the built-in Slack sign-in window.".into()),
                fallback_available: true,
            },
            AppError::ProfileNotFound(_) => CommandErrorPayload {
                code: "profile_not_found",
                message: self.to_string(),
                hint: Some("Refresh browsers and pick an existing profile.".into()),
                fallback_available: true,
            },
            AppError::NoSlackSession(_) => CommandErrorPayload {
                code: "no_slack_session",
                message: self.to_string(),
                hint: Some("Sign in at https://app.slack.com in this browser profile, or use the built-in Slack sign-in window.".into()),
                fallback_available: true,
            },
            AppError::CookieDecryptionFailed(_) => CommandErrorPayload {
                code: "cookie_decryption_failed",
                message: self.to_string(),
                hint: Some("Allow OS Keychain access for browser Safe Storage, or use the built-in Slack sign-in window.".into()),
                fallback_available: true,
            },
            AppError::AppBoundEncryption => CommandErrorPayload {
                code: "app_bound_encryption",
                message: self.to_string(),
                hint: Some("Modern Chromium App-Bound Encryption prevents direct cookie reads. Use the built-in Slack sign-in window instead.".into()),
                fallback_available: true,
            },
            AppError::DbscCookieInvalid => CommandErrorPayload {
                code: "dbsc_cookie_invalid",
                message: self.to_string(),
                hint: Some("Chrome binds this Slack session to your device hardware key, so copied cookies are rejected by Slack. Use the built-in Slack sign-in window below instead.".into()),
                fallback_available: true,
            },
            AppError::SessionExpired(_) => CommandErrorPayload {
                code: "session_expired",
                message: self.to_string(),
                hint: Some("Re-import your browser session or sign in again.".into()),
                fallback_available: true,
            },
            AppError::WorkspaceNotFound(_) => CommandErrorPayload {
                code: "workspace_not_found",
                message: self.to_string(),
                hint: None,
                fallback_available: false,
            },
            AppError::SlackApi { hint, .. } => CommandErrorPayload {
                code: "slack_api_error",
                message: self.to_string(),
                hint: hint.clone(),
                fallback_available: false,
            },
            AppError::RateLimited { .. } => CommandErrorPayload {
                code: "rate_limited",
                message: self.to_string(),
                hint: Some("Slack is temporarily rate limiting requests. Wait a moment and retry.".into()),
                fallback_available: false,
            },
            AppError::Network(_) => CommandErrorPayload {
                code: "network_error",
                message: self.to_string(),
                hint: Some("Check your internet connection, VPN, or proxy settings.".into()),
                fallback_available: false,
            },
            AppError::Database(_) => CommandErrorPayload {
                code: "database_error",
                message: self.to_string(),
                hint: None,
                fallback_available: false,
            },
            AppError::Keychain(_) => CommandErrorPayload {
                code: "keychain_error",
                message: self.to_string(),
                hint: Some("Verify that your OS Keychain / Credential Manager is unlocked.".into()),
                fallback_available: false,
            },
            AppError::Internal(_) => CommandErrorPayload {
                code: "internal_error",
                message: self.to_string(),
                hint: None,
                fallback_available: false,
            },
        }
    }
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        self.to_payload().serialize(serializer)
    }
}

impl From<sqlx::Error> for AppError {
    fn from(err: sqlx::Error) -> Self {
        AppError::Database(err.to_string())
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(err: rusqlite::Error) -> Self {
        AppError::Database(err.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
