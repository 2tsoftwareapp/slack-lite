use std::path::Path;

use aes::cipher::{block_padding::Pkcs7, BlockDecryptMut, KeyIvInit};
use aes::Aes128;
use cbc::Decryptor;
use hmac::Hmac;
use pbkdf2::pbkdf2;
use sha1::Sha1;
use zeroize::Zeroizing;

use crate::error::{AppError, AppResult};
use crate::models::BrowserId;
use crate::session::browser::spec_for;

type Aes128CbcDec = Decryptor<Aes128>;

/// Chromium v24+ (Chrome 130+) prepends a 32-byte SHA-256 hash of `host_key` to the
/// decrypted cookie value before encryption.
const CHROMIUM_HOST_HASH_PREFIX_LEN: usize = 32;

/// Decrypts a single Chromium cookie's `encrypted_value` using OS-native key derivation.
pub fn decrypt_chromium_cookie(
    browser_id: BrowserId,
    data_dir: &Path,
    encrypted: &[u8],
    db_meta_version: i64,
) -> AppResult<Zeroizing<String>> {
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
        let _ = data_dir;
        if prefix != b"v10" {
            return Err(AppError::CookieDecryptionFailed(format!(
                "Unsupported macOS Chromium cookie prefix: {:?}",
                String::from_utf8_lossy(prefix)
            )));
        }
        let secret = read_macos_safe_storage_password(browser_id)?;
        decrypt_chromium_cbc_pbkdf2(secret.as_bytes(), 1003, ciphertext)?
    };

    #[cfg(target_os = "windows")]
    let raw_plaintext = {
        let _ = browser_id;
        if prefix == b"v20" {
            return Err(AppError::AppBoundEncryption);
        }
        if prefix != b"v10" && prefix != b"v11" {
            return Err(AppError::CookieDecryptionFailed(format!(
                "Unsupported Windows Chromium cookie prefix: {:?}",
                String::from_utf8_lossy(prefix)
            )));
        }
        let key = read_windows_local_state_key(data_dir)?;
        decrypt_chromium_aes_gcm(&key, ciphertext)?
    };

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    let raw_plaintext = {
        let _ = data_dir;
        let password = match prefix {
            b"v11" => read_linux_secret_service_password(browser_id)?,
            b"v10" => Zeroizing::new("peanuts".to_string()),
            _ => {
                return Err(AppError::CookieDecryptionFailed(format!(
                    "Unsupported Linux Chromium cookie prefix: {:?}",
                    String::from_utf8_lossy(prefix)
                )));
            }
        };
        decrypt_chromium_cbc_pbkdf2(password.as_bytes(), 1, ciphertext)?
    };

    let decoded = strip_host_hash_if_needed(&raw_plaintext, db_meta_version)?;
    Ok(Zeroizing::new(decoded))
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

pub(crate) fn decrypt_chromium_cbc_pbkdf2(
    password: &[u8],
    iterations: u32,
    ciphertext: &[u8],
) -> AppResult<Zeroizing<Vec<u8>>> {
    let mut key = Zeroizing::new([0u8; 16]);
    pbkdf2::<Hmac<Sha1>>(password, b"saltysalt", iterations, &mut *key)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("PBKDF2 derivation failed: {e}")))?;

    let iv = [b' '; 16];
    let mut buf = Zeroizing::new(ciphertext.to_vec());
    let decrypted = Aes128CbcDec::new_from_slices(&*key, &iv)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("AES-128-CBC init failed: {e}")))?
        .decrypt_padded_mut::<Pkcs7>(&mut buf)
        .map_err(|_| {
            AppError::CookieDecryptionFailed(
                "AES-128-CBC decryption or PKCS7 unpadding failed (key mismatch).".to_string(),
            )
        })?;

    Ok(Zeroizing::new(decrypted.to_vec()))
}

#[cfg(target_os = "macos")]
fn read_macos_safe_storage_password(browser_id: BrowserId) -> AppResult<Zeroizing<String>> {
    let spec = spec_for(browser_id);
    let entry = keyring::Entry::new(spec.keychain_service, spec.keychain_account).map_err(|e| {
        AppError::CookieDecryptionFailed(format!(
            "Could not open macOS Keychain entry '{}': {e}",
            spec.keychain_service
        ))
    })?;
    let password = entry.get_password().map_err(|e| {
        AppError::CookieDecryptionFailed(format!(
            "Could not read '{}' from macOS Keychain: {e}",
            spec.keychain_service
        ))
    })?;
    Ok(Zeroizing::new(password))
}

#[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
fn read_linux_secret_service_password(browser_id: BrowserId) -> AppResult<Zeroizing<String>> {
    let spec = spec_for(browser_id);
    let candidates = [
        (spec.keychain_service, spec.linux_secret_app),
        ("Chrome Safe Storage", "chrome"),
        ("Chromium Safe Storage", "chromium"),
    ];
    for (service, account) in candidates {
        if let Ok(entry) = keyring::Entry::new(service, account) {
            if let Ok(password) = entry.get_password() {
                return Ok(Zeroizing::new(password));
            }
        }
    }
    Ok(Zeroizing::new("peanuts".to_string()))
}

#[cfg(target_os = "windows")]
fn read_windows_local_state_key(data_dir: &Path) -> AppResult<Zeroizing<Vec<u8>>> {
    use base64::Engine;
    let raw = std::fs::read_to_string(data_dir.join("Local State")).map_err(|e| {
        AppError::CookieDecryptionFailed(format!("Could not read Local State: {e}"))
    })?;
    let json: serde_json::Value = serde_json::from_str(&raw).map_err(|e| {
        AppError::CookieDecryptionFailed(format!("Invalid Local State JSON: {e}"))
    })?;
    let b64 = json
        .pointer("/os_crypt/encrypted_key")
        .and_then(serde_json::Value::as_str)
        .ok_or_else(|| {
            AppError::CookieDecryptionFailed("Local State missing os_crypt.encrypted_key".into())
        })?;
    let decoded = base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("Base64 decode failed: {e}")))?;
    if !decoded.starts_with(b"DPAPI") {
        return Err(AppError::CookieDecryptionFailed(
            "Local State key does not start with DPAPI prefix".into(),
        ));
    }
    dpapi_unprotect(&decoded[5..])
}

#[cfg(target_os = "windows")]
fn dpapi_unprotect(data: &[u8]) -> AppResult<Zeroizing<Vec<u8>>> {
    use std::ptr;
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptUnprotectData, CRYPT_INTEGER_BLOB};

    let mut in_blob = CRYPT_INTEGER_BLOB {
        cbData: data.len() as u32,
        pbData: data.as_ptr() as *mut u8,
    };
    let mut out_blob = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };

    let ok = unsafe {
        CryptUnprotectData(
            &mut in_blob,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            0,
            &mut out_blob,
        )
    };
    if ok == 0 {
        return Err(AppError::CookieDecryptionFailed(
            "Windows DPAPI CryptUnprotectData failed".into(),
        ));
    }
    let slice = unsafe { std::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize) };
    let result = Zeroizing::new(slice.to_vec());
    unsafe {
        LocalFree(out_blob.pbData as _);
    }
    Ok(result)
}

#[cfg(target_os = "windows")]
fn decrypt_chromium_aes_gcm(key: &[u8], ciphertext: &[u8]) -> AppResult<Zeroizing<Vec<u8>>> {
    use aes_gcm::{aead::Aead, Aes256Gcm, KeyInit, Nonce};
    if ciphertext.len() < 12 + 16 {
        return Err(AppError::CookieDecryptionFailed(
            "AES-GCM ciphertext too short".into(),
        ));
    }
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("AES-256-GCM init failed: {e}")))?;
    let nonce = Nonce::from_slice(&ciphertext[..12]);
    let plaintext = cipher
        .decrypt(nonce, &ciphertext[12..])
        .map_err(|_| AppError::CookieDecryptionFailed("AES-256-GCM decryption failed".into()))?;
    Ok(Zeroizing::new(plaintext))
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
        let mut key = [0u8; 16];
        pbkdf2::<Hmac<Sha1>>(password, b"saltysalt", 1003, &mut key).unwrap();
        let iv = [b' '; 16];

        let mut payload = vec![0xABu8; 32]; // simulated 32-byte host SHA-256 prefix
        payload.extend_from_slice(b"xoxd-example-cookie-value");

        let mut buf = vec![0u8; payload.len() + 16];
        buf[..payload.len()].copy_from_slice(&payload);
        let ct = Aes128CbcEnc::new_from_slices(&key, &iv)
            .unwrap()
            .encrypt_padded_mut::<Pkcs7>(&mut buf, payload.len())
            .unwrap()
            .to_vec();

        let decrypted = decrypt_chromium_cbc_pbkdf2(password, 1003, &ct).unwrap();
        let cookie_val = strip_host_hash_if_needed(&decrypted, 24).unwrap();
        assert_eq!(cookie_val, "xoxd-example-cookie-value");
    }
}
