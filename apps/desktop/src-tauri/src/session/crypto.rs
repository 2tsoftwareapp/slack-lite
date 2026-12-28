#[cfg(any(target_os = "macos", target_os = "windows"))]
use std::collections::HashMap;
use std::path::Path;
#[cfg(any(target_os = "macos", target_os = "windows"))]
use std::sync::{OnceLock, RwLock};

use aes::cipher::{block_padding::Pkcs7, BlockDecryptMut, KeyIvInit};
use aes::Aes128;
#[cfg(any(target_os = "macos", target_os = "windows"))]
use base64::Engine;
use cbc::Decryptor;
use hmac::Hmac;
use pbkdf2::pbkdf2;
use sha1::Sha1;
use zeroize::Zeroizing;

use crate::error::{AppError, AppResult};
use crate::models::BrowserId;
use crate::session::platform_keys;
use crate::session::storage::CredentialStore;

type Aes128CbcDec = Decryptor<Aes128>;

/// Chromium v24+ (Chrome 130+) prepends a 32-byte SHA-256 hash of `host_key` before encryption.
const CHROMIUM_HOST_HASH_PREFIX_LEN: usize = 32;

#[cfg(any(target_os = "macos", target_os = "windows"))]
/// In-memory cache of derived per-browser keys so we never query OS Keychain more than once
/// per browser during an app session (fixing the 26x-per-import password prompt bug).
fn key_cache() -> &'static RwLock<HashMap<String, Zeroizing<Vec<u8>>>> {
    static CACHE: OnceLock<RwLock<HashMap<String, Zeroizing<Vec<u8>>>>> = OnceLock::new();
    CACHE.get_or_init(|| RwLock::new(HashMap::new()))
}

/// Pre-resolved cipher material for decrypting multiple cookies from one Chromium profile
/// with at most ONE OS Keychain read.
pub struct BrowserCookieKey {
    #[cfg(target_os = "macos")]
    aes128_key: Zeroizing<[u8; 16]>,
    #[cfg(target_os = "windows")]
    aes256_key: Zeroizing<Vec<u8>>,
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    v11_key: Option<Zeroizing<[u8; 16]>>,
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    v10_key: Zeroizing<[u8; 16]>,
}

impl BrowserCookieKey {
    pub fn resolve(
        browser_id: BrowserId,
        data_dir: &Path,
        cred_store: &CredentialStore,
    ) -> AppResult<Self> {
        #[cfg(target_os = "macos")]
        {
            let _ = data_dir;
            let cache_key = format!("macos:{}", browser_id.as_str());
            let raw_key = load_or_derive_key(&cache_key, cred_store, || {
                let password = platform_keys::read_macos_safe_storage_password(browser_id)?;
                derive_pbkdf2_key(password.as_bytes(), 1003)
            })?;
            let mut arr = Zeroizing::new([0u8; 16]);
            if raw_key.len() != 16 {
                return Err(AppError::CookieDecryptionFailed(
                    "Invalid cached AES-128 key length.".into(),
                ));
            }
            arr.copy_from_slice(&raw_key);
            Ok(Self { aes128_key: arr })
        }

        #[cfg(target_os = "windows")]
        {
            let cache_key = format!("win:{}", browser_id.as_str());
            let aes256_key = load_or_derive_key(&cache_key, cred_store, || {
                platform_keys::read_windows_local_state_key(data_dir)
            })?;
            Ok(Self { aes256_key })
        }

        #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
        {
            let _ = (data_dir, cred_store);
            let v10_vec = derive_pbkdf2_key(b"peanuts", 1)?;
            let mut v10_key = Zeroizing::new([0u8; 16]);
            v10_key.copy_from_slice(&v10_vec);

            let v11_key = platform_keys::read_linux_secret_service_password(browser_id)
                .ok()
                .and_then(|pw| derive_pbkdf2_key(pw.as_bytes(), 1).ok())
                .map(|vec| {
                    let mut arr = Zeroizing::new([0u8; 16]);
                    arr.copy_from_slice(&vec);
                    arr
                });

            Ok(Self { v11_key, v10_key })
        }
    }

    pub fn decrypt(&self, encrypted: &[u8], db_meta_version: i64) -> AppResult<Zeroizing<String>> {
        if encrypted.is_empty() {
            return Ok(Zeroizing::new(String::new()));
        }
        if encrypted.len() < 3 {
            return Ok(Zeroizing::new(
                String::from_utf8_lossy(encrypted).to_string(),
            ));
        }

        let prefix = &encrypted[..3];
        let ciphertext = &encrypted[3..];

        #[cfg(target_os = "macos")]
        let raw_plaintext = {
            if prefix != b"v10" {
                return Err(AppError::CookieDecryptionFailed(format!(
                    "Unsupported macOS Chromium cookie prefix: {:?}",
                    String::from_utf8_lossy(prefix)
                )));
            }
            decrypt_aes128_cbc(&self.aes128_key, ciphertext)?
        };

        #[cfg(target_os = "windows")]
        let raw_plaintext = {
            if prefix == b"v20" {
                return Err(AppError::AppBoundEncryption);
            }
            if prefix != b"v10" && prefix != b"v11" {
                return Err(AppError::CookieDecryptionFailed(format!(
                    "Unsupported Windows Chromium cookie prefix: {:?}",
                    String::from_utf8_lossy(prefix)
                )));
            }
            platform_keys::decrypt_chromium_aes_gcm(&self.aes256_key, ciphertext)?
        };

        #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
        let raw_plaintext = match prefix {
            b"v11" => {
                let key = self.v11_key.as_ref().unwrap_or(&self.v10_key);
                decrypt_aes128_cbc(key, ciphertext)?
            }
            b"v10" => decrypt_aes128_cbc(&self.v10_key, ciphertext)?,
            _ => {
                return Err(AppError::CookieDecryptionFailed(format!(
                    "Unsupported Linux Chromium cookie prefix: {:?}",
                    String::from_utf8_lossy(prefix)
                )));
            }
        };

        let decoded = strip_host_hash_if_needed(&raw_plaintext, db_meta_version)?;
        Ok(Zeroizing::new(decoded))
    }
}

#[cfg(any(target_os = "macos", target_os = "windows"))]
fn load_or_derive_key<F>(
    cache_key: &str,
    cred_store: &CredentialStore,
    derive_fn: F,
) -> AppResult<Zeroizing<Vec<u8>>>
where
    F: FnOnce() -> AppResult<Zeroizing<Vec<u8>>>,
{
    if let Ok(guard) = key_cache().read() {
        if let Some(existing) = guard.get(cache_key) {
            return Ok(existing.clone());
        }
    }

    // In debug builds using the 0600 dev file, reuse the previously derived key so
    // macOS never re-prompts for the login password across debug rebuilds.
    if cfg!(debug_assertions) && cred_store.is_dev_file_mode() {
        if let Ok(Some(creds)) = cred_store.load() {
            if let Some(b64) = creds.dev_browser_keys.get(cache_key) {
                if let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64) {
                    let key = Zeroizing::new(bytes);
                    if let Ok(mut guard) = key_cache().write() {
                        guard.insert(cache_key.to_string(), key.clone());
                    }
                    return Ok(key);
                }
            }
        }
    }

    let derived = derive_fn()?;

    if let Ok(mut guard) = key_cache().write() {
        guard.insert(cache_key.to_string(), derived.clone());
    }

    if cfg!(debug_assertions) && cred_store.is_dev_file_mode() {
        if let Ok(mut creds) = cred_store.load().map(|opt| opt.unwrap_or_default()) {
            let encoded = base64::engine::general_purpose::STANDARD.encode(derived.as_slice());
            creds
                .dev_browser_keys
                .insert(cache_key.to_string(), encoded);
            let _ = cred_store.save(&creds);
        }
    }

    Ok(derived)
}

fn derive_pbkdf2_key(password: &[u8], iterations: u32) -> AppResult<Zeroizing<Vec<u8>>> {
    let mut key = Zeroizing::new(vec![0u8; 16]);
    pbkdf2::<Hmac<Sha1>>(password, b"saltysalt", iterations, &mut key)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("PBKDF2 derivation failed: {e}")))?;
    Ok(key)
}

fn decrypt_aes128_cbc(key: &[u8; 16], ciphertext: &[u8]) -> AppResult<Zeroizing<Vec<u8>>> {
    let iv = [b' '; 16];
    let mut buf = Zeroizing::new(ciphertext.to_vec());
    let decrypted = Aes128CbcDec::new_from_slices(key, &iv)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("AES-128-CBC init failed: {e}")))?
        .decrypt_padded_mut::<Pkcs7>(&mut buf)
        .map_err(|_| {
            AppError::CookieDecryptionFailed(
                "AES-128-CBC decryption or PKCS7 unpadding failed (key mismatch).".to_string(),
            )
        })?;
    Ok(Zeroizing::new(decrypted.to_vec()))
}

fn strip_host_hash_if_needed(plaintext: &[u8], db_meta_version: i64) -> AppResult<String> {
    if db_meta_version >= 24 && plaintext.len() > CHROMIUM_HOST_HASH_PREFIX_LEN {
        if let Ok(stripped) = std::str::from_utf8(&plaintext[CHROMIUM_HOST_HASH_PREFIX_LEN..]) {
            return Ok(stripped.to_string());
        }
    }
    if let Ok(full) = std::str::from_utf8(plaintext) {
        return Ok(full.to_string());
    }
    if plaintext.len() > CHROMIUM_HOST_HASH_PREFIX_LEN {
        if let Ok(stripped) = std::str::from_utf8(&plaintext[CHROMIUM_HOST_HASH_PREFIX_LEN..]) {
            return Ok(stripped.to_string());
        }
    }
    Err(AppError::CookieDecryptionFailed(
        "Decrypted cookie bytes were not valid UTF-8.".to_string(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use aes::cipher::{block_padding::Pkcs7, BlockEncryptMut};
    use cbc::Encryptor;

    type Aes128CbcEnc = Encryptor<Aes128>;

    #[test]
    fn decrypts_cbc_and_strips_v24_host_hash() {
        let password = b"test-chrome-safe-storage";
        let derived = derive_pbkdf2_key(password, 1003).unwrap();
        let mut key = [0u8; 16];
        key.copy_from_slice(&derived);
        let iv = [b' '; 16];

        let mut payload = vec![0xABu8; 32];
        payload.extend_from_slice(b"xoxd-example-cookie-value");

        let mut buf = vec![0u8; payload.len() + 16];
        buf[..payload.len()].copy_from_slice(&payload);
        let ct = Aes128CbcEnc::new_from_slices(&key, &iv)
            .unwrap()
            .encrypt_padded_mut::<Pkcs7>(&mut buf, payload.len())
            .unwrap()
            .to_vec();

        let decrypted = decrypt_aes128_cbc(&key, &ct).unwrap();
        let cookie_val = strip_host_hash_if_needed(&decrypted, 24).unwrap();
        assert_eq!(cookie_val, "xoxd-example-cookie-value");
    }
}
