//! A second launch hands its arguments to the running app and exits, so only one window,
//! tray icon and database writer exists.

use tauri::{AppHandle, Emitter, Runtime, Wry};

pub fn plugin() -> tauri::plugin::TauriPlugin<Wry> {
    tauri_plugin_single_instance::init(|app, args, _cwd| on_second_launch(app, args))
}

fn on_second_launch<R: Runtime>(app: &AppHandle<R>, args: Vec<String>) {
    crate::tray::show_main_window(app);
    if let Some(link) = crate::deep_link::extract_deep_link_from_args(args) {
        crate::deep_link::store_pending_deep_link(link);
        let _ = app.emit("slack:tray-action", "deep_link");
    }
}
