use std::path::PathBuf;

use crate::error::{AppError, AppResult};
use crate::models::AutostartState;

const LAUNCH_AGENT_LABEL: &str = "com.slacklite.desktop";
const MINIMIZED_ARG: &str = "--minimized";

pub fn has_minimized_arg<I, S>(args: I) -> bool
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    args.into_iter().any(|a| a.as_ref() == MINIMIZED_ARG)
}

fn xml_escape(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

pub fn render_macos_plist(exe_path: &str, start_minimized: bool) -> String {
    let min_arg = if start_minimized {
        format!("\n        <string>{MINIMIZED_ARG}</string>")
    } else {
        String::new()
    };
    format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>{LAUNCH_AGENT_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>{}</string>{min_arg}
    </array>
    <key>RunAtLoad</key>
    <true/>
</dict>
</plist>
"#,
        xml_escape(exe_path)
    )
}

pub fn render_linux_desktop(exe_path: &str, start_minimized: bool) -> String {
    let escaped = exe_path.replace('"', "\\\"");
    let exec = if start_minimized {
        format!("\"{escaped}\" {MINIMIZED_ARG}")
    } else {
        format!("\"{escaped}\"")
    };
    format!(
        "[Desktop Entry]\nType=Application\nName=Slack Lite\nComment=Local-first desktop Slack client\nExec={exec}\nTerminal=false\nX-GNOME-Autostart-enabled=true\n"
    )
}

#[cfg(target_os = "macos")]
fn autostart_file_path() -> AppResult<PathBuf> {
    let home = dirs::home_dir()
        .ok_or_else(|| AppError::Internal("Could not resolve home directory".into()))?;
    Ok(home
        .join("Library")
        .join("LaunchAgents")
        .join(format!("{LAUNCH_AGENT_LABEL}.plist")))
}

#[cfg(target_os = "linux")]
fn autostart_file_path() -> AppResult<PathBuf> {
    let config = dirs::config_dir()
        .or_else(|| dirs::home_dir().map(|h| h.join(".config")))
        .ok_or_else(|| AppError::Internal("Could not resolve XDG config directory".into()))?;
    Ok(config.join("autostart").join("slacklite.desktop"))
}

fn current_exe_string() -> AppResult<String> {
    let path = std::env::current_exe()
        .map_err(|e| AppError::Internal(format!("Could not resolve executable path: {e}")))?;
    Ok(path.to_string_lossy().to_string())
}

pub fn read_autostart_state() -> AppResult<AutostartState> {
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        let path = autostart_file_path()?;
        if !path.exists() {
            return Ok(AutostartState {
                enabled: false,
                start_minimized: false,
            });
        }
        let content = std::fs::read_to_string(&path).unwrap_or_default();
        return Ok(AutostartState {
            enabled: true,
            start_minimized: content.contains(MINIMIZED_ARG),
        });
    }

    #[cfg(target_os = "windows")]
    {
        let output = std::process::Command::new("reg")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "SlackLite",
            ])
            .output();
        return match output {
            Ok(out) if out.status.success() => {
                let stdout = String::from_utf8_lossy(&out.stdout);
                Ok(AutostartState {
                    enabled: true,
                    start_minimized: stdout.contains(MINIMIZED_ARG),
                })
            }
            _ => Ok(AutostartState {
                enabled: false,
                start_minimized: false,
            }),
        };
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    Ok(AutostartState {
        enabled: false,
        start_minimized: false,
    })
}

pub fn write_autostart_state(enabled: bool, start_minimized: bool) -> AppResult<AutostartState> {
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        let path = autostart_file_path()?;
        if !enabled {
            if path.exists() {
                std::fs::remove_file(&path).map_err(|e| {
                    AppError::Internal(format!("Failed to remove autostart entry: {e}"))
                })?;
            }
            return Ok(AutostartState {
                enabled: false,
                start_minimized: false,
            });
        }
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| {
                AppError::Internal(format!("Failed to create autostart directory: {e}"))
            })?;
        }
        let exe = current_exe_string()?;
        #[cfg(target_os = "macos")]
        let content = render_macos_plist(&exe, start_minimized);
        #[cfg(target_os = "linux")]
        let content = render_linux_desktop(&exe, start_minimized);
        std::fs::write(&path, content)
            .map_err(|e| AppError::Internal(format!("Failed to write autostart entry: {e}")))?;
        return Ok(AutostartState {
            enabled: true,
            start_minimized,
        });
    }

    #[cfg(target_os = "windows")]
    {
        if !enabled {
            let _ = std::process::Command::new("reg")
                .args([
                    "delete",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    "SlackLite",
                    "/f",
                ])
                .status();
            return Ok(AutostartState {
                enabled: false,
                start_minimized: false,
            });
        }
        let exe = current_exe_string()?;
        let value = if start_minimized {
            format!("\"{exe}\" {MINIMIZED_ARG}")
        } else {
            format!("\"{exe}\"")
        };
        let status = std::process::Command::new("reg")
            .args([
                "add",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "SlackLite",
                "/t",
                "REG_SZ",
                "/d",
                &value,
                "/f",
            ])
            .status()
            .map_err(|e| AppError::Internal(format!("Failed to update Windows Run key: {e}")))?;
        if !status.success() {
            return Err(AppError::Internal(format!(
                "reg.exe exited with status {status}"
            )));
        }
        return Ok(AutostartState {
            enabled: true,
            start_minimized,
        });
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        let _ = (enabled, start_minimized);
        Ok(AutostartState {
            enabled: false,
            start_minimized: false,
        })
    }
}

#[tauri::command]
pub async fn get_autostart_state() -> AppResult<AutostartState> {
    read_autostart_state()
}

#[tauri::command]
pub async fn set_autostart(enabled: bool, start_minimized: bool) -> AppResult<AutostartState> {
    write_autostart_state(enabled, start_minimized)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_macos_plist_and_linux_desktop_with_minimized_flag() {
        let plist = render_macos_plist(
            "/Applications/Slack Lite.app/Contents/MacOS/slacklite",
            true,
        );
        assert!(plist.contains("<string>com.slacklite.desktop</string>"));
        assert!(plist.contains("<string>--minimized</string>"));
        assert!(plist.contains("<true/>"));

        let desktop = render_linux_desktop("/usr/bin/slacklite", true);
        assert!(desktop.contains("Exec=\"/usr/bin/slacklite\" --minimized"));
        assert!(has_minimized_arg(["slacklite", "--minimized"]));
        assert!(!has_minimized_arg(["slacklite"]));
    }
}
