pub mod autostart;
pub mod badge;
pub mod commands;
pub mod database;
pub mod deep_link;
pub mod error;
#[cfg(all(target_os = "linux", debug_assertions))]
mod linux_dock;
pub mod metrics;
pub mod models;
pub mod models_extras;
pub mod models_metrics;
pub mod notifications;
pub mod providers;
pub mod realtime;
pub mod session;
#[cfg(not(debug_assertions))]
mod single_instance;
pub mod slack;
pub mod state;
pub mod sync;
pub mod tray;
pub mod updater;

use tauri::Manager;
use tracing_subscriber::EnvFilter;

use crate::database::LocalDatabase;
use crate::session::storage::CredentialStore;
use crate::state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("slacklite_lib=info,warn"));
    let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();

    let builder = tauri::Builder::default();
    // Must be the first plugin. Dev builds skip it so they can run beside the installed app,
    // which shares the same identifier.
    #[cfg(not(debug_assertions))]
    let builder = builder.plugin(crate::single_instance::plugin());

    builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            #[cfg(all(target_os = "linux", debug_assertions))]
            if let Err(err) = crate::linux_dock::register_dev_desktop_entry() {
                tracing::warn!("Dock icon registration failed: {err}");
            }
            let app_data_dir = app.path().app_data_dir()?;
            let db_path = app_data_dir.join("slacklite.db");
            let db = tauri::async_runtime::block_on(LocalDatabase::connect(&db_path))
                .map_err(|e| std::io::Error::other(e.to_string()))?;
            let cred_store = if cfg!(debug_assertions)
                && std::env::var("SLACKLITE_USE_KEYCHAIN").as_deref() != Ok("1")
            {
                tracing::info!(
                    "Debug mode: using 0600 local dev credential file (set SLACKLITE_USE_KEYCHAIN=1 to force OS Keychain)"
                );
                CredentialStore::local_dev_file(app_data_dir.join("session.dev.json"))
            } else {
                CredentialStore::system_keychain()
            };
            app.manage(AppState::new(db, cred_store));
            if let Err(err) = crate::tray::setup_tray(app) {
                tracing::warn!("System tray unavailable: {err}");
            }
            if crate::autostart::has_minimized_arg(std::env::args()) {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }
            if let Some(link) = crate::deep_link::extract_deep_link_from_args(std::env::args()) {
                crate::deep_link::store_pending_deep_link(link);
            }
            Ok(())
        })
        .on_window_event(crate::tray::handle_window_event)
        .invoke_handler(tauri::generate_handler![
            commands::session::detect_browsers,
            commands::session::list_browser_profiles,
            commands::session::import_session,
            commands::session::start_webview_login,
            commands::session::open_slack_in_browser,
            commands::session::open_external_url,
            commands::session::validate_session,
            commands::session::refresh_session,
            commands::session::disconnect_workspace,
            commands::slack::list_workspaces,
            commands::slack::set_active_workspace,
            commands::slack::list_conversations,
            commands::slack::get_messages,
            commands::slack::get_messages_around,
            commands::slack::send_message,
            commands::slack::edit_message,
            commands::slack::delete_message,
            commands::slack::add_reaction,
            commands::slack::get_thread,
            commands::slack::search_messages,
            commands::slack::search_local_messages,
            commands::slack::download_file,
            commands::slack::reveal_in_file_manager,
            commands::export::export_channel_archive,
            commands::slack::fetch_file_preview,
            commands::slack::set_channel_starred,
            commands::sidebar::mark_channel_read,
            commands::sidebar::mark_channel_unread,
            commands::sidebar::leave_channel,
            commands::sidebar::browse_channels,
            commands::sidebar::join_channel,
            commands::sidebar::list_workspace_users,
            commands::sidebar::open_dm,
            commands::sidebar::list_drafts,
            commands::sidebar::save_draft,
            commands::sidebar::list_threads_overview,
            commands::sidebar::list_workspace_files,
            commands::metrics::get_runtime_metrics,
            commands::metrics::get_detailed_metrics,
            commands::metrics::optimize_local_db,
            commands::metrics::get_storage_breakdown,
            commands::metrics::clear_local_cache,
            commands::extras::list_pins,
            commands::extras::add_pin,
            commands::extras::remove_pin,
            commands::extras::list_bookmarks,
            commands::extras::list_custom_emojis,
            commands::extras::get_user_dnd,
            commands::extras::schedule_message,
            commands::extras::upload_file_bytes,
            commands::extras::list_channel_files,
            commands::extras::send_desktop_notification,
            commands::extras::focus_main_window,
            tray::update_tray_state,
            tray::set_minimize_to_tray,
            autostart::get_autostart_state,
            autostart::set_autostart,
            deep_link::take_pending_deep_link,
            deep_link::parse_deep_link_url,
            updater::check_for_updates,
            updater::install_update,
            commands::extras::set_channel_topic,
            commands::extras::set_channel_purpose,
            commands::extras::read_local_file_for_upload,
            commands::realtime::start_realtime,
            commands::realtime::stop_realtime,
            commands::realtime::get_realtime_status,
            commands::realtime::subscribe_presence,
            commands::realtime::get_users_presence,
            commands::realtime::set_user_presence,
            commands::realtime::list_outbox,
            commands::realtime::enqueue_outbox,
            commands::realtime::remove_outbox,
            commands::realtime::mark_outbox_error,
            commands::channel_admin::create_channel,
            commands::channel_admin::rename_channel,
            commands::channel_admin::convert_channel_to_private,
            commands::channel_admin::convert_channel_to_public,
            commands::channel_admin::archive_channel,
            commands::channel_admin::unarchive_channel,
            commands::channel_members::list_channel_members,
            commands::channel_members::invite_channel_members,
            commands::channel_members::kick_channel_member,
            commands::bookmarks::add_bookmark,
            commands::block_actions::invoke_block_action,
            commands::app_views::get_app_home_view,
            commands::app_views::submit_app_modal,
            commands::canvases::list_channel_canvases,
            commands::canvases::get_channel_canvas,
            commands::canvases::save_channel_canvas,
            commands::lists::list_channel_lists,
            commands::lists::upsert_list_item,
            commands::lists::delete_list_item,
            commands::workflows::list_channel_workflows,
            commands::workflows::trigger_workflow_shortcut,
            commands::ai_catchup::summarize_messages_ai,
            commands::bookmarks::edit_bookmark,
            commands::bookmarks::remove_bookmark,
            commands::sections::list_sidebar_sections,
            commands::sections::create_sidebar_section,
            commands::sections::rename_sidebar_section,
            commands::sections::delete_sidebar_section,
            commands::sections::move_channel_to_section,
            commands::slack_connect::list_connect_invites,
            commands::slack_connect::invite_external_to_channel,
            commands::slack_connect::accept_connect_invite,
            commands::slack_connect::decline_connect_invite,
            commands::user_groups::list_user_groups,
            commands::slash::set_user_status,
            commands::slash::set_user_dnd,
            commands::slash::add_reminder,
            commands::later::list_saved_later,
            commands::later::update_saved_later,
            commands::reminders::list_reminders,
            commands::reminders::complete_reminder,
            commands::reminders::delete_reminder,
            commands::custom_emoji::list_custom_emoji_entries,
            commands::custom_emoji::add_custom_emoji,
            commands::custom_emoji::add_custom_emoji_alias,
            commands::custom_emoji::remove_custom_emoji,
            commands::file_actions::get_file_details,
            commands::file_actions::share_file_to_channel,
            commands::file_actions::rename_file,
            commands::file_actions::delete_file,
            commands::user_profile::get_user_profile,
            commands::user_profile::update_user_profile,
            commands::user_profile::upload_user_avatar,
            commands::reminders::snooze_reminder,
            commands::slash::execute_slash_command,
            commands::scheduled::list_scheduled_messages,
            commands::scheduled::delete_scheduled_message,
            commands::scheduled::reschedule_message,
            commands::scheduled::send_scheduled_now,
            commands::scheduled::list_sent_messages,
        ])
        .run(tauri::generate_context!())
        .expect("error while running SlackLite");
}
