#[cfg(target_os = "windows")]
use std::path::Path;

use zeroize::Zeroizing;

#[cfg(any(target_os = "macos", target_os = "windows"))]
use crate::error::AppError;
use crate::error::AppResult;
use crate::models::BrowserId;
#[cfg(not(target_os = "windows"))]
use crate::session::browser::spec_for;

#[cfg(target_os = "macos")]
pub fn read_macos_safe_storage_password(browser_id: BrowserId) -> AppResult<Zeroizing<String>> {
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
pub fn read_linux_secret_service_password(browser_id: BrowserId) -> AppResult<Zeroizing<String>> {
    let spec = spec_for(browser_id);
    for application in [spec.linux_secret_app, "chrome", "chromium"] {
        if let Some(password) = search_secret_by_application(application) {
            return Ok(password);
        }
    }
    Ok(Zeroizing::new("peanuts".to_string()))
}

// Chromium stores its Safe Storage secret under the `application` attribute only, so
// `keyring::Entry` (which searches by `service`/`username`) never finds it.
#[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
fn search_secret_by_application(application: &str) -> Option<Zeroizing<String>> {
    use dbus_secret_service::{EncryptionType, SecretService};

    let service = SecretService::connect(EncryptionType::Plain).ok()?;
    let found = service
        .search_items(std::collections::HashMap::from([(
            "application",
            application,
        )]))
        .ok()?;
    let item = found.unlocked.first().or_else(|| found.locked.first())?;
    item.unlock().ok()?;
    let secret = Zeroizing::new(item.get_secret().ok()?);
    std::str::from_utf8(&secret)
        .ok()
        .map(|password| Zeroizing::new(password.to_string()))
}

#[cfg(target_os = "windows")]
pub fn read_windows_local_state_key(data_dir: &Path) -> AppResult<Zeroizing<Vec<u8>>> {
    use base64::Engine;
    let raw = std::fs::read_to_string(data_dir.join("Local State")).map_err(|e| {
        AppError::CookieDecryptionFailed(format!("Could not read Local State: {e}"))
    })?;
    let json: serde_json::Value = serde_json::from_str(&raw)
        .map_err(|e| AppError::CookieDecryptionFailed(format!("Invalid Local State JSON: {e}")))?;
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
pub fn decrypt_chromium_aes_gcm(key: &[u8], ciphertext: &[u8]) -> AppResult<Zeroizing<Vec<u8>>> {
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
