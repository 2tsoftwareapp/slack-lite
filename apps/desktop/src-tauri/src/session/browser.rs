use std::path::{Path, PathBuf};

use crate::error::{AppError, AppResult};
use crate::models::{BrowserId, DetectedBrowser};
use crate::session::firefox::{
    candidate_firefox_data_dirs, list_firefox_profiles, looks_like_firefox_data_dir,
};
use crate::session::profile::list_chromium_profiles;

#[derive(Debug, Clone)]
pub struct ChromiumBrowserSpec {
    pub id: BrowserId,
    pub name: &'static str,
    pub keychain_service: &'static str,
    pub keychain_account: &'static str,
    pub linux_secret_app: &'static str,
}

pub const CHROMIUM_BROWSERS: &[ChromiumBrowserSpec] = &[
    ChromiumBrowserSpec {
        id: BrowserId::Chrome,
        name: "Google Chrome",
        keychain_service: "Chrome Safe Storage",
        keychain_account: "Chrome",
        linux_secret_app: "chrome",
    },
    ChromiumBrowserSpec {
        id: BrowserId::Chromium,
        name: "Chromium",
        keychain_service: "Chromium Safe Storage",
        keychain_account: "Chromium",
        linux_secret_app: "chromium",
    },
    ChromiumBrowserSpec {
        id: BrowserId::Edge,
        name: "Microsoft Edge",
        keychain_service: "Microsoft Edge Safe Storage",
        keychain_account: "Microsoft Edge",
        linux_secret_app: "edge",
    },
    ChromiumBrowserSpec {
        id: BrowserId::Brave,
        name: "Brave",
        keychain_service: "Brave Safe Storage",
        keychain_account: "Brave",
        linux_secret_app: "brave",
    },
];

pub fn spec_for(browser_id: BrowserId) -> &'static ChromiumBrowserSpec {
    CHROMIUM_BROWSERS
        .iter()
        .find(|spec| spec.id == browser_id)
        .expect("all BrowserId variants have a spec")
}

pub fn candidate_data_dirs(browser_id: BrowserId) -> Vec<PathBuf> {
    if browser_id == BrowserId::Firefox {
        return candidate_firefox_data_dirs();
    }

    let home = match dirs::home_dir() {
        Some(h) => h,
        None => return Vec::new(),
    };

    #[cfg(target_os = "macos")]
    {
        let app_support = home.join("Library/Application Support");
        match browser_id {
            BrowserId::Chrome => vec![
                app_support.join("Google/Chrome"),
                app_support.join("Google/Chrome Beta"),
            ],
            BrowserId::Chromium => vec![app_support.join("Chromium")],
            BrowserId::Edge => vec![app_support.join("Microsoft Edge")],
            BrowserId::Brave => vec![app_support.join("BraveSoftware/Brave-Browser")],
            BrowserId::Firefox => unreachable!(),
        }
    }

    #[cfg(target_os = "windows")]
    {
        let local_app_data = dirs::data_local_dir().unwrap_or_else(|| home.join("AppData/Local"));
        match browser_id {
            BrowserId::Chrome => vec![local_app_data.join("Google/Chrome/User Data")],
            BrowserId::Chromium => vec![local_app_data.join("Chromium/User Data")],
            BrowserId::Edge => vec![local_app_data.join("Microsoft/Edge/User Data")],
            BrowserId::Brave => vec![local_app_data.join("BraveSoftware/Brave-Browser/User Data")],
            BrowserId::Firefox => unreachable!(),
        }
    }

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        let config = dirs::config_dir().unwrap_or_else(|| home.join(".config"));
        match browser_id {
            BrowserId::Chrome => vec![
                config.join("google-chrome"),
                config.join("google-chrome-beta"),
                home.join(".var/app/com.google.Chrome/config/google-chrome"),
            ],
            BrowserId::Chromium => vec![
                config.join("chromium"),
                home.join(".var/app/org.chromium.Chromium/config/chromium"),
                home.join("snap/chromium/common/chromium"),
            ],
            BrowserId::Edge => vec![
                config.join("microsoft-edge"),
                home.join(".var/app/com.microsoft.Edge/config/microsoft-edge"),
            ],
            BrowserId::Brave => vec![
                config.join("BraveSoftware/Brave-Browser"),
                home.join(".var/app/com.brave.Browser/config/BraveSoftware/Brave-Browser"),
            ],
            BrowserId::Firefox => unreachable!(),
        }
    }
}

fn looks_like_chromium_data_dir(path: &Path) -> bool {
    path.join("Local State").is_file() || path.join("Default").is_dir()
}

pub fn resolve_browser_data_dir(browser_id: BrowserId) -> AppResult<PathBuf> {
    for candidate in candidate_data_dirs(browser_id) {
        let valid = if browser_id == BrowserId::Firefox {
            looks_like_firefox_data_dir(&candidate)
        } else {
            looks_like_chromium_data_dir(&candidate)
        };
        if valid {
            return Ok(candidate);
        }
    }
    Err(AppError::BrowserNotFound(
        browser_id.display_name().to_string(),
    ))
}

pub fn detect_installed_browsers() -> Vec<DetectedBrowser> {
    let mut detected = Vec::new();

    for spec in CHROMIUM_BROWSERS {
        if let Ok(data_dir) = resolve_browser_data_dir(spec.id) {
            let profile_count = list_chromium_profiles(spec.id, &data_dir, false)
                .map(|p| p.len())
                .unwrap_or(0);
            if profile_count > 0 {
                detected.push(DetectedBrowser {
                    id: spec.id,
                    name: spec.name.to_string(),
                    family: "chromium".to_string(),
                    data_dir: data_dir.to_string_lossy().to_string(),
                    profile_count,
                });
            }
        }
    }

    if let Ok(data_dir) = resolve_browser_data_dir(BrowserId::Firefox) {
        let profile_count = list_firefox_profiles(&data_dir, false)
            .map(|p| p.len())
            .unwrap_or(0);
        if profile_count > 0 {
            detected.push(DetectedBrowser {
                id: BrowserId::Firefox,
                name: BrowserId::Firefox.display_name().to_string(),
                family: "firefox".to_string(),
                data_dir: data_dir.to_string_lossy().to_string(),
                profile_count,
            });
        }
    }

    detected
}
