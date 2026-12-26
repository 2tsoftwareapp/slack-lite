use std::collections::HashMap;
use std::fmt;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};

use serde::{Deserialize, Serialize};
use zeroize::{Zeroize, ZeroizeOnDrop};

use crate::error::{AppError, AppResult};

const KEYCHAIN_SERVICE: &str = "com.slacklite.desktop";
const KEYCHAIN_ACCOUNT: &str = "session_credentials_v1";

/// Stored locally in OS Keychain (or a 0600 dev file in debug builds).
/// Never logged, never stored in SQLite, never sent to React.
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
    /// Dev-only cached derived browser cookie keys (base64, never populated in release builds).
    #[serde(default)]
    #[zeroize(skip)]
    pub dev_browser_keys: HashMap<String, String>,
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
enum StorageBackend {
    SystemKeychain,
    LocalDevFile(PathBuf),
    #[cfg(test)]
    InMemory,
}

#[derive(Clone)]
pub struct CredentialStore {
    backend: StorageBackend,
    cache: Arc<RwLock<Option<SessionCredentials>>>,
}

impl CredentialStore {
    pub fn system_keychain() -> Self {
        Self {
            backend: StorageBackend::SystemKeychain,
            cache: Arc::new(RwLock::new(None)),
        }
    }

    /// Dev-only local file backend (0600 permissions) to avoid macOS Keychain prompts
    /// after every debug rebuild. Release builds always use `system_keychain()`.
    pub fn local_dev_file(path: PathBuf) -> Self {
        Self {
            backend: StorageBackend::LocalDevFile(path),
            cache: Arc::new(RwLock::new(None)),
        }
    }

    #[cfg(test)]
    pub fn in_memory() -> Self {
        Self {
            backend: StorageBackend::InMemory,
            cache: Arc::new(RwLock::new(None)),
        }
    }

    fn entry() -> AppResult<keyring::Entry> {
        keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT)
            .map_err(|e| AppError::Keychain(format!("Unable to access OS Keychain entry: {e}")))
    }

    pub fn is_dev_file_mode(&self) -> bool {
        matches!(self.backend, StorageBackend::LocalDevFile(_))
    }

    pub fn load(&self) -> AppResult<Option<SessionCredentials>> {
        if let Ok(guard) = self.cache.read() {
            if let Some(creds) = guard.as_ref() {
                return Ok(Some(creds.clone()));
            }
        }

        let loaded = match &self.backend {
            #[cfg(test)]
            StorageBackend::InMemory => None,
            StorageBackend::LocalDevFile(path) => read_dev_file(path)?,
            StorageBackend::SystemKeychain => read_keychain()?,
        };

        if let Some(ref creds) = loaded {
            if let Ok(mut guard) = self.cache.write() {
                *guard = Some(creds.clone());
            }
        }
        Ok(loaded)
    }

    pub fn save(&self, creds: &SessionCredentials) -> AppResult<()> {
        match &self.backend {
            #[cfg(test)]
            StorageBackend::InMemory => {}
            StorageBackend::LocalDevFile(path) => write_dev_file(path, creds)?,
            StorageBackend::SystemKeychain => write_keychain(creds)?,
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
        match &self.backend {
            #[cfg(test)]
            StorageBackend::InMemory => Ok(()),
            StorageBackend::LocalDevFile(path) => match fs::remove_file(path) {
                Ok(()) => Ok(()),
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
                Err(e) => Err(AppError::Keychain(format!(
                    "Failed to delete dev credential file: {e}"
                ))),
            },
            StorageBackend::SystemKeychain => {
                let entry = Self::entry()?;
                match entry.delete_credential() {
                    Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
                    Err(e) => Err(AppError::Keychain(format!(
                        "Failed to delete credentials from OS Keychain: {e}"
                    ))),
                }
            }
        }
    }
}

fn read_keychain() -> AppResult<Option<SessionCredentials>> {
    let entry = CredentialStore::entry()?;
    match entry.get_password() {
        Ok(raw) => serde_json::from_str(&raw).map(Some).map_err(|e| {
            AppError::Keychain(format!("Corrupt credential payload in Keychain: {e}"))
        }),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(AppError::Keychain(format!(
            "Failed to read credentials from OS Keychain: {e}"
        ))),
    }
}

fn write_keychain(creds: &SessionCredentials) -> AppResult<()> {
    let raw = serde_json::to_string(creds)
        .map_err(|e| AppError::Keychain(format!("Failed to serialize credentials: {e}")))?;
    let entry = CredentialStore::entry()?;
    entry
        .set_password(&raw)
        .map_err(|e| AppError::Keychain(format!("Failed to store credentials in OS Keychain: {e}")))
}

fn read_dev_file(path: &Path) -> AppResult<Option<SessionCredentials>> {
    match fs::read_to_string(path) {
        Ok(raw) => serde_json::from_str(&raw)
            .map(Some)
            .map_err(|e| AppError::Keychain(format!("Corrupt dev credential file: {e}"))),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(AppError::Keychain(format!(
            "Failed to read dev credential file: {e}"
        ))),
    }
}

fn write_dev_file(path: &Path, creds: &SessionCredentials) -> AppResult<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| {
            AppError::Keychain(format!("Failed to create credential directory: {e}"))
        })?;
    }
    let raw = serde_json::to_string(creds)
        .map_err(|e| AppError::Keychain(format!("Failed to serialize credentials: {e}")))?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, raw)
        .map_err(|e| AppError::Keychain(format!("Failed to write dev credential file: {e}")))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp_path, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp_path, path)
        .map_err(|e| AppError::Keychain(format!("Failed to finalize dev credential file: {e}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_creds() -> SessionCredentials {
        let mut tokens = HashMap::new();
        tokens.insert("T1".into(), "xoxc-secret-token".into());
        SessionCredentials {
            d_cookie: "xoxd-super-secret".into(),
            cookie_header: "d=xoxd-super-secret".into(),
            user_agent: "Mozilla/5.0".into(),
            workspace_tokens: tokens,
            workspace_cookies: HashMap::new(),
            dev_browser_keys: HashMap::new(),
            cookie_expires_at: None,
        }
    }

    #[test]
    fn debug_redacts_secrets() {
        let debug_str = format!("{:?}", sample_creds());
        assert!(!debug_str.contains("xoxd-super-secret"));
        assert!(!debug_str.contains("xoxc-secret-token"));
        assert!(debug_str.contains("[REDACTED]"));
    }

    #[test]
    fn in_memory_store_roundtrip_and_remove() {
        let store = CredentialStore::in_memory();
        store.save(&sample_creds()).unwrap();
        assert_eq!(
            store.load().unwrap().unwrap().token_for("T1"),
            Some("xoxc-secret-token")
        );
        store.remove_workspace("T1").unwrap();
        assert!(store.load().unwrap().is_none());
    }

    #[test]
    fn local_dev_file_roundtrip_and_cleanup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("session.dev.json");
        let store = CredentialStore::local_dev_file(path.clone());
        store.save(&sample_creds()).unwrap();
        assert!(path.is_file());

        // Reload via fresh store instance (cold cache)
        let fresh = CredentialStore::local_dev_file(path.clone());
        assert_eq!(
            fresh.load().unwrap().unwrap().token_for("T1"),
            Some("xoxc-secret-token")
        );

        fresh.clear_all().unwrap();
        assert!(!path.exists());
    }
}
