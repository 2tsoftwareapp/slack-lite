use tauri::{AppHandle, State};

use crate::error::AppResult;
use crate::realtime::RealtimeStatus;
use crate::state::AppState;

#[tauri::command]
pub async fn start_realtime(
    workspace_id: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<()> {
    state
        .realtime
        .start(workspace_id, app, state.cred_store.clone());
    Ok(())
}

#[tauri::command]
pub async fn stop_realtime(state: State<'_, AppState>) -> AppResult<()> {
    state.realtime.stop();
    Ok(())
}

#[tauri::command]
pub async fn get_realtime_status(state: State<'_, AppState>) -> AppResult<RealtimeStatus> {
    Ok(state.realtime.status())
}
