use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::State;

use crate::error::AppResult;
use crate::models::RuntimeMetrics;
use crate::state::AppState;

const MEMORY_TARGET_MB: f64 = 200.0;

#[tauri::command]
pub async fn get_runtime_metrics(state: State<'_, AppState>) -> AppResult<RuntimeMetrics> {
    let (workspace_count, conversation_count, cached_message_count) = state.db.counts().await?;
    let pid = Pid::from_u32(std::process::id());

    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::Some(&[pid]), true);

    let (rss_mb, virtual_mb) = sys
        .process(pid)
        .map(|p| {
            (
                (p.memory() as f64) / (1024.0 * 1024.0),
                (p.virtual_memory() as f64) / (1024.0 * 1024.0),
            )
        })
        .unwrap_or((0.0, 0.0));

    Ok(RuntimeMetrics {
        rss_mb: (rss_mb * 10.0).round() / 10.0,
        virtual_mb: (virtual_mb * 10.0).round() / 10.0,
        target_mb: MEMORY_TARGET_MB,
        workspace_count,
        conversation_count,
        cached_message_count,
        provider_mode: state.provider.mode().to_string(),
    })
}
