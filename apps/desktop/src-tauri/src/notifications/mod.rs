use crate::error::{AppError, AppResult};

pub fn notifications_supported() -> bool {
    true
}

#[cfg(target_os = "macos")]
fn escape_applescript(s: &str) -> String {
    s.replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace(['\n', '\r'], " ")
}

/// Dispatches a native OS desktop notification without requiring heavy runtime daemons.
pub fn send_native_notification(
    title: &str,
    body: &str,
    subtitle: Option<&str>,
    sound: bool,
) -> AppResult<()> {
    let clean_title: String = title.trim().chars().take(120).collect();
    let clean_body: String = body.trim().chars().take(240).collect();
    let clean_sub: Option<String> = subtitle
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(100).collect());

    #[cfg(target_os = "macos")]
    {
        let mut script = format!(
            "display notification \"{}\" with title \"{}\"",
            escape_applescript(&clean_body),
            escape_applescript(&clean_title)
        );
        if let Some(sub) = clean_sub.as_deref() {
            script.push_str(&format!(" subtitle \"{}\"", escape_applescript(sub)));
        }
        if sound {
            script.push_str(" sound name \"Glass\"");
        }
        let status = std::process::Command::new("osascript")
            .args(["-e", &script])
            .status()
            .map_err(|e| AppError::Internal(format!("Failed to invoke osascript: {e}")))?;
        if !status.success() {
            return Err(AppError::Internal(format!(
                "Desktop notification failed with status {status}"
            )));
        }
        Ok(())
    }

    #[cfg(target_os = "linux")]
    {
        let _ = (clean_sub, sound);
        let output = std::process::Command::new("notify-send")
            .args([
                "--app-name=SlackLite",
                "--action=default=Open",
                &clean_title,
                &clean_body,
            ])
            .output()
            .map_err(|e| AppError::Internal(format!("Failed to invoke notify-send: {e}")))?;
        if !output.status.success() {
            return Err(AppError::Internal(format!(
                "notify-send exited with status {}",
                output.status
            )));
        }
        return Ok(());
    }

    #[cfg(target_os = "windows")]
    {
        let _ = (clean_sub, sound);
        let ps = format!(
            "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null; \
            $t = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02); \
            $t.GetElementsByTagName('text')[0].AppendChild($t.CreateTextNode('{}')) > $null; \
            $t.GetElementsByTagName('text')[1].AppendChild($t.CreateTextNode('{}')) > $null; \
            [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('SlackLite').Show([Windows.UI.Notifications.ToastNotification]::new($t))",
            clean_title.replace('\'', "''"),
            clean_body.replace('\'', "''")
        );
        let _ = std::process::Command::new("powershell")
            .args(["-NoProfile", "-Command", &ps])
            .status();
        return Ok(());
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        let _ = (clean_title, clean_body, clean_sub, sound);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn notifications_supported_returns_true() {
        assert!(notifications_supported());
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn escapes_applescript_quotes_and_newlines() {
        assert_eq!(
            escape_applescript("hi \"a\"\nline\\2"),
            "hi \\\"a\\\" line\\\\2"
        );
    }
}
