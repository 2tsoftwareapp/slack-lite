use std::sync::atomic::{AtomicBool, Ordering};

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};

use crate::error::AppResult;

pub const TRAY_ID: &str = "slacklite-tray";

static MINIMIZE_TO_TRAY: AtomicBool = AtomicBool::new(true);

pub fn is_minimize_to_tray_enabled() -> bool {
    MINIMIZE_TO_TRAY.load(Ordering::Relaxed)
}

pub fn set_minimize_to_tray_flag(enabled: bool) {
    MINIMIZE_TO_TRAY.store(enabled, Ordering::Relaxed);
}

pub fn format_tray_title(unread_count: u32, has_unreads: bool, dnd_active: bool) -> String {
    let mut parts: Vec<String> = Vec::new();
    if unread_count > 0 {
        let label = if unread_count > 99 {
            "99+".to_string()
        } else {
            unread_count.to_string()
        };
        parts.push(label);
    } else if has_unreads {
        parts.push("•".to_string());
    }
    if dnd_active {
        parts.push("zZ".to_string());
    }
    if parts.is_empty() {
        String::new()
    } else {
        format!(" {}", parts.join(" "))
    }
}

pub fn format_tray_tooltip(unread_count: u32, has_unreads: bool, dnd_active: bool) -> String {
    let mut status = Vec::new();
    if unread_count > 0 {
        status.push(format!(
            "{unread_count} unread {}",
            if unread_count == 1 {
                "mention"
            } else {
                "mentions"
            }
        ));
    } else if has_unreads {
        status.push("Unread messages".to_string());
    }
    if dnd_active {
        status.push("Notifications paused".to_string());
    }
    if status.is_empty() {
        "Slack Lite".to_string()
    } else {
        format!("Slack Lite — {}", status.join(" · "))
    }
}

pub(crate) fn show_main_window<R: tauri::Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Initializes the native System Tray / Menu Bar icon and context menu.
pub fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "tray:show", "Open Slack Lite", true, None::<&str>)?;
    let status_item = MenuItem::with_id(app, "tray:status", "Set status…", true, None::<&str>)?;
    let dnd_1h = MenuItem::with_id(
        app,
        "tray:dnd_1h",
        "Pause notifications (1 hour)",
        true,
        None::<&str>,
    )?;
    let dnd_resume = MenuItem::with_id(
        app,
        "tray:dnd_resume",
        "Resume notifications",
        true,
        None::<&str>,
    )?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "tray:quit", "Quit Slack Lite", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &open_item,
            &status_item,
            &dnd_1h,
            &dnd_resume,
            &sep,
            &quit_item,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .tooltip("Slack Lite")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "tray:show" => show_main_window(app),
            "tray:status" => {
                show_main_window(app);
                let _ = app.emit("slack:tray-action", "open_status");
            }
            "tray:dnd_1h" => {
                let _ = app.emit("slack:tray-action", "dnd_1h");
            }
            "tray:dnd_resume" => {
                let _ = app.emit("slack:tray-action", "dnd_resume");
            }
            "tray:quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    let _ = builder.build(app)?;
    Ok(())
}

/// Handles main window close requests: hides to tray when `minimize_to_tray` is active.
pub fn handle_window_event(window: &tauri::Window, event: &WindowEvent) {
    if window.label() != "main" {
        return;
    }
    if let WindowEvent::CloseRequested { api, .. } = event {
        if is_minimize_to_tray_enabled() {
            api.prevent_close();
            let _ = window.hide();
        }
    }
}

#[tauri::command]
pub async fn update_tray_state(
    app: AppHandle,
    unread_count: u32,
    has_unreads: bool,
    dnd_active: bool,
    show_dock_badge: Option<bool>,
) -> AppResult<()> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let tooltip = format_tray_tooltip(unread_count, has_unreads, dnd_active);
        let _ = tray.set_tooltip(Some(tooltip));
        #[cfg(target_os = "macos")]
        {
            let title = format_tray_title(unread_count, has_unreads, dnd_active);
            let _ = tray.set_title(if title.is_empty() { None } else { Some(title) });
        }
    }
    crate::badge::apply_dock_badge(
        &app,
        unread_count,
        has_unreads,
        show_dock_badge.unwrap_or(true),
    );
    Ok(())
}

#[tauri::command]
pub async fn set_minimize_to_tray(enabled: bool) -> AppResult<()> {
    set_minimize_to_tray_flag(enabled);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_tray_title_and_tooltip_states() {
        assert_eq!(format_tray_title(0, false, false), "");
        assert_eq!(format_tray_title(0, true, false), " •");
        assert_eq!(format_tray_title(4, true, false), " 4");
        assert_eq!(format_tray_title(120, true, true), " 99+ zZ");

        assert_eq!(format_tray_tooltip(0, false, false), "Slack Lite");
        assert_eq!(
            format_tray_tooltip(1, true, false),
            "Slack Lite — 1 unread mention"
        );
        assert_eq!(
            format_tray_tooltip(3, true, true),
            "Slack Lite — 3 unread mentions · Notifications paused"
        );
    }

    #[test]
    fn toggles_minimize_to_tray_flag() {
        set_minimize_to_tray_flag(false);
        assert!(!is_minimize_to_tray_enabled());
        set_minimize_to_tray_flag(true);
        assert!(is_minimize_to_tray_enabled());
    }
}
