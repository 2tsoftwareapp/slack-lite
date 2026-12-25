use tauri::State;

use crate::error::{AppError, AppResult};
use crate::metrics::NETWORK_TELEMETRY;
use crate::models::{DetailedMetrics, RuntimeMetrics, StorageMetrics};
use crate::state::AppState;

const MEMORY_TARGET_MB: f64 = 200.0;

#[tauri::command]
pub async fn get_runtime_metrics(state: State<'_, AppState>) -> AppResult<RuntimeMetrics> {
    let (workspace_count, conversation_count, cached_message_count) = state.db.counts().await?;
    let snap = {
        let mut collector = state
            .metrics
            .lock()
            .map_err(|_| AppError::Internal("Metrics collector lock poisoned".into()))?;
        collector.sample()
    };

    Ok(RuntimeMetrics {
        rss_mb: snap.total_rss_mb,
        core_rss_mb: snap.core_rss_mb,
        virtual_mb: snap.total_virtual_mb,
        cpu_percent: snap.total_cpu_percent,
        target_mb: MEMORY_TARGET_MB,
        workspace_count,
        conversation_count,
        cached_message_count,
        provider_mode: state.provider.mode().to_string(),
    })
}

#[tauri::command]
pub async fn get_detailed_metrics(state: State<'_, AppState>) -> AppResult<DetailedMetrics> {
    let storage = state.db.storage_stats().await?;
    let snap = {
        let mut collector = state
            .metrics
            .lock()
            .map_err(|_| AppError::Internal("Metrics collector lock poisoned".into()))?;
        collector.sample()
    };

    let summary = RuntimeMetrics {
        rss_mb: snap.total_rss_mb,
        core_rss_mb: snap.core_rss_mb,
        virtual_mb: snap.total_virtual_mb,
        cpu_percent: snap.total_cpu_percent,
        target_mb: MEMORY_TARGET_MB,
        workspace_count: storage.workspace_count,
        conversation_count: storage.conversation_count,
        cached_message_count: storage.cached_message_count,
        provider_mode: state.provider.mode().to_string(),
    };

    Ok(DetailedMetrics {
        summary,
        peak_rss_mb: snap.peak_rss_mb,
        system_total_ram_mb: snap.system_total_ram_mb,
        system_used_ram_mb: snap.system_used_ram_mb,
        cpu_core_count: snap.cpu_core_count,
        uptime_secs: snap.uptime_secs,
        total_threads: snap.total_threads,
        processes: snap.processes,
        storage,
        network: NETWORK_TELEMETRY.snapshot(),
        history: snap.history,
    })
}

#[tauri::command]
pub async fn optimize_local_db(state: State<'_, AppState>) -> AppResult<StorageMetrics> {
    state.db.optimize().await
}
