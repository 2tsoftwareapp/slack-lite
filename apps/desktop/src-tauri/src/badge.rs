use tauri::{AppHandle, Manager};

/// Formats the macOS Dock badge label: numeric count (`1`..`99+`), `•` for unread-only, or `None`.
pub fn format_dock_badge_label(unread_count: u32, has_unreads: bool) -> Option<String> {
    if unread_count > 0 {
        Some(if unread_count > 99 {
            "99+".to_string()
        } else {
            unread_count.to_string()
        })
    } else if has_unreads {
        Some("•".to_string())
    } else {
        None
    }
}

/// Builds a crisp 16x16 RGBA red notification dot for Windows Taskbar overlay icons.
#[cfg(any(target_os = "windows", test))]
pub fn render_overlay_dot_rgba(is_mention: bool) -> Vec<u8> {
    const SIZE: usize = 16;
    let mut rgba = vec![0_u8; SIZE * SIZE * 4];
    let (r, g, b): (u8, u8, u8) = if is_mention {
        (0xE0, 0x1E, 0x5A) // Slack crimson for mentions
    } else {
        (0x1D, 0x9B, 0xD1) // Slack blue for unread dot
    };
    let center = 7.5_f32;
    let radius = 6.5_f32;
    for y in 0..SIZE {
        for x in 0..SIZE {
            let dx = x as f32 - center;
            let dy = y as f32 - center;
            let dist = (dx * dx + dy * dy).sqrt();
            if dist <= radius {
                let alpha = if dist > radius - 1.0 {
                    ((radius - dist).clamp(0.0, 1.0) * 255.0) as u8
                } else {
                    255
                };
                let idx = (y * SIZE + x) * 4;
                rgba[idx] = r;
                rgba[idx + 1] = g;
                rgba[idx + 2] = b;
                rgba[idx + 3] = alpha;
            }
        }
    }
    rgba
}

/// Updates the native OS Dock / Taskbar unread badge across macOS, Linux, and Windows.
pub fn apply_dock_badge(app: &AppHandle, unread_count: u32, has_unreads: bool, enabled: bool) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let (count, unread) = if enabled {
        (unread_count, has_unreads)
    } else {
        (0, false)
    };

    #[cfg(target_os = "macos")]
    {
        let label = format_dock_badge_label(count, unread);
        let _ = window.set_badge_label(label);
    }

    #[cfg(target_os = "linux")]
    {
        let badge = if count > 0 {
            Some(count as i64)
        } else if unread {
            Some(1)
        } else {
            None
        };
        let _ = window.set_badge_count(badge);
    }

    #[cfg(target_os = "windows")]
    {
        if count > 0 || unread {
            let rgba = render_overlay_dot_rgba(count > 0);
            let icon = tauri::image::Image::new_owned(rgba, 16, 16);
            let _ = window.set_overlay_icon(Some(icon));
        } else {
            let _ = window.set_overlay_icon(None);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_dock_badge_labels_accurately() {
        assert_eq!(format_dock_badge_label(0, false), None);
        assert_eq!(format_dock_badge_label(0, true), Some("•".into()));
        assert_eq!(format_dock_badge_label(5, true), Some("5".into()));
        assert_eq!(format_dock_badge_label(150, true), Some("99+".into()));
    }

    #[test]
    fn renders_16x16_windows_overlay_rgba_buffer() {
        let mention = render_overlay_dot_rgba(true);
        assert_eq!(mention.len(), 16 * 16 * 4);
        // Center pixel (8, 8) should be opaque crimson.
        let center_idx = (8 * 16 + 8) * 4;
        assert_eq!(
            &mention[center_idx..center_idx + 4],
            &[0xE0, 0x1E, 0x5A, 255]
        );
        // Corner pixel (0, 0) should be transparent.
        assert_eq!(mention[3], 0);
    }
}
