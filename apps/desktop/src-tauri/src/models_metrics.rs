use serde::{Deserialize, Serialize};

/// Runtime resource & telemetry DTOs shared with the Resource Monitor view.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeMetrics {
    pub rss_mb: f64,
    pub core_rss_mb: f64,
    pub virtual_mb: f64,
    pub cpu_percent: f64,
    pub target_mb: f64,
    pub workspace_count: i64,
    pub conversation_count: i64,
    pub cached_message_count: i64,
    pub provider_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessMetrics {
    pub pid: u32,
    pub parent_pid: Option<u32>,
    pub name: String,
    pub role: String,
    pub rss_mb: f64,
    pub virtual_mb: f64,
    pub cpu_percent: f64,
    pub thread_count: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageMetrics {
    pub db_bytes: u64,
    pub wal_bytes: u64,
    pub shm_bytes: u64,
    pub downloads_bytes: u64,
    pub fts_enabled: bool,
    pub workspace_count: i64,
    pub conversation_count: i64,
    pub cached_message_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkMetrics {
    pub total_requests: u64,
    pub failed_requests: u64,
    pub rate_limited_count: u64,
    pub bytes_received: u64,
    pub bytes_sent: u64,
    pub in_flight_requests: u64,
    pub last_latency_ms: Option<u64>,
    pub last_sync_at_ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MetricsSample {
    pub timestamp_ms: i64,
    pub total_rss_mb: f64,
    pub core_rss_mb: f64,
    pub cpu_percent: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetailedMetrics {
    pub summary: RuntimeMetrics,
    pub peak_rss_mb: f64,
    pub system_total_ram_mb: f64,
    pub system_used_ram_mb: f64,
    pub cpu_core_count: u32,
    pub uptime_secs: u64,
    pub total_threads: Option<u32>,
    pub processes: Vec<ProcessMetrics>,
    pub storage: StorageMetrics,
    pub network: NetworkMetrics,
    pub history: Vec<MetricsSample>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceStorageBreakdown {
    pub workspace_id: String,
    pub workspace_name: String,
    pub conversation_count: i64,
    pub message_count: i64,
    pub estimated_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageBreakdown {
    pub db_bytes: u64,
    pub wal_bytes: u64,
    pub downloads_bytes: u64,
    pub workspaces: Vec<WorkspaceStorageBreakdown>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearCacheResult {
    pub freed_bytes: u64,
    pub deleted_files: u64,
    pub storage: StorageMetrics,
}
