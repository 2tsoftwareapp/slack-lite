use std::collections::HashMap;
use std::fmt;
use std::sync::{Arc, RwLock};

use serde::{Deserialize, Serialize};
use zeroize::{Zeroize, ZeroizeOnDrop};

use crate::error::{AppError, AppResult};

const KEYCHAIN_SERVICE: &str = "com.slacklite.desktop";
const KEYCHAIN_ACCOUNT: &str = "session_credentials_v1";

/// Stored locally in OS Keychain only. Never logged, never stored in SQLite, never sent to React.
#[derive(Clone, Default, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
pub struct SessionCredentials {
    pub d_cookie: String,
    pub cookie_header: String,
    pub user_agent: String,
    #[zeroize(skip)]
    pub workspace_tokens: HashMap<String, String>,
    #[serde(default)]
    #[zeroize(skip)]
    pub workspace_cookies: HashMap<String, String>,
    pub cookie_expires_at: Option<i64>,
}

impl fmt::Debug for SessionCredentials {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("SessionCredentials")
            .field("d_cookie", &"[REDACTED]")
            .field("cookie_header", &"[REDACTED]")
            .field("workspace_count", &self.workspace_tokens.len())
            .field("cookie_expires_at", &self.cookie_expires_at)
            .finish()
    }
}

impl SessionCredentials {
    pub fn token_for(&self, workspace_id: &str) -> Option<&str> {
        self.workspace_tokens.get(workspace_id).map(String::as_str)
    }

    pub fn effective_cookie_header(&self) -> String {
        if !self.cookie_header.trim().is_empty() {
            self.cookie_header.clone()
        } else if !self.d_cookie.is_empty() {
            format!("d={}", self.d_cookie)
        } else {
            String::new()
        }
    }

    pub fn cookie_header_for(&self, workspace_id: &str) -> String {
        if let Some(ws_cookie) = self.workspace_cookies.get(workspace_id) {
            if !ws_cookie.trim().is_empty() {
                return ws_cookie.clone();
            }
        }
        self.effective_cookie_header()
    }
}

#[derive(Clone)]
pub struct CredentialStore {
    in_memory_only: bool,
    cache: Arc<RwLock<Option<SessionCredentials>>>,
}

impl CredentialStore {
    pub fn system_keychain() -> Self {
        Self {
            in_memory_only: false,
            cache: Arc::new(RwLock::new(None)),
        }
    }

    #[cfg(test)]
    pub fn in_memory() -> Self {
        Self {
            in_memory_only: true,
            cache: Arc::new(RwLock::new(None)),
        }
    }

    fn entry() -> AppResult<keyring::Entry> {
        keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT)
            .map_err(|e| AppError::Keychain(format!("Unable to access OS Keychain entry: {e}")))
    }

    pub fn load(&self) -> AppResult<Option<SessionCredentials>> {
        if let Ok(guard) = self.cache.read() {
            if let Some(creds) = guard.as_ref() {
                return Ok(Some(creds.clone()));
            }
        }
        if self.in_memory_only {
            return Ok(None);
        }

        let entry = Self::entry()?;
        match entry.get_password() {
            Ok(raw) => {
                let creds: SessionCredentials = serde_json::from_str(&raw).map_err(|e| {
                    AppError::Keychain(format!("Corrupt credential payload in Keychain: {e}"))
                })?;
                if let Ok(mut guard) = self.cache.write() {
                    *guard = Some(creds.clone());
                }
                Ok(Some(creds))
            }
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(AppError::Keychain(format!(
                "Failed to read credentials from OS Keychain: {e}"
            ))),
        }
    }

    pub fn save(&self, creds: &SessionCredentials) -> AppResult<()> {
        if !self.in_memory_only {
            let raw = serde_json::to_string(creds)
                .map_err(|e| AppError::Keychain(format!("Failed to serialize credentials: {e}")))?;
            let entry = Self::entry()?;
            entry.set_password(&raw).map_err(|e| {
                AppError::Keychain(format!("Failed to store credentials in OS Keychain: {e}"))
            })?;
        }
        if let Ok(mut guard) = self.cache.write() {
            *guard = Some(creds.clone());
        }
        Ok(())
    }

    pub fn remove_workspace(&self, workspace_id: &str) -> AppResult<()> {
        let Some(mut creds) = self.load()? else {
            return Ok(());
        };
        creds.workspace_tokens.remove(workspace_id);
        creds.workspace_cookies.remove(workspace_id);
        if creds.workspace_tokens.is_empty() {
            self.clear_all()?;
        } else {
            self.save(&creds)?;
        }
        Ok(())
    }

    pub fn clear_all(&self) -> AppResult<()> {
        if let Ok(mut guard) = self.cache.write() {
            *guard = None;
        }
        if self.in_memory_only {
            return Ok(());
        }
        let entry = Self::entry()?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(AppError::Keychain(format!(
                "Failed to delete credentials from OS Keychain: {e}"
            ))),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn debug_redacts_secrets() {
        let mut tokens = HashMap::new();
        tokens.insert("T1".into(), "xoxc-secret-token".into());
        let creds = SessionCredentials {
            d_cookie: "xoxd-super-secret".into(),
            cookie_header: "d=xoxd-super-secret".into(),
            user_agent: "Mozilla/5.0".into(),
            workspace_tokens: tokens,
            workspace_cookies: HashMap::new(),
            cookie_expires_at: None,
        };
        let debug_str = format!("{creds:?}");
        assert!(!debug_str.contains("xoxd-super-secret"));
        assert!(!debug_str.contains("xoxc-secret-token"));
        assert!(debug_str.contains("[REDACTED]"));
    }

    #[test]
    fn in_memory_store_roundtrip_and_remove() {
        let store = CredentialStore::in_memory();
        let mut tokens = HashMap::new();
        tokens.insert("T1".into(), "xoxc-1".into());
        let creds = SessionCredentials {
            d_cookie: "xoxd-1".into(),
            cookie_header: "d=xoxd-1".into(),
            user_agent: "UA".into(),
            workspace_tokens: tokens,
            workspace_cookies: HashMap::new(),
            cookie_expires_at: None,
        };
        store.save(&creds).unwrap();
        assert_eq!(store.load().unwrap().unwrap().token_for("T1"), Some("xoxc-1"));
        store.remove_workspace("T1").unwrap();
        assert!(store.load().unwrap().is_none());
    }
}
