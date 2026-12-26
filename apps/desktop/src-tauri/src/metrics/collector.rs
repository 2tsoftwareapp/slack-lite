use std::collections::{HashMap, VecDeque};
use std::time::Instant;

use chrono::Utc;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, RefreshKind, System};

use crate::models::{MetricsSample, ProcessMetrics};

const MAX_HISTORY_SAMPLES: usize = 60;
const MIN_SAMPLE_INTERVAL_MS: i64 = 800;

#[cfg(target_os = "macos")]
#[repr(C)]
struct RusageInfoV2 {
    ri_uuid: [u8; 16],
    ri_user_time: u64,
    ri_system_time: u64,
    ri_pkg_idle_wkups: u64,
    ri_interrupt_wkups: u64,
    ri_pageins: u64,
    ri_wired_size: u64,
    ri_resident_size: u64,
    ri_phys_footprint: u64,
    ri_proc_start_abstime: u64,
    ri_proc_exit_abstime: u64,
    ri_child_user_time: u64,
    ri_child_system_time: u64,
    ri_child_pkg_idle_wkups: u64,
    ri_child_interrupt_wkups: u64,
    ri_child_pageins: u64,
    ri_child_elapsed_abstime: u64,
    ri_diskio_bytesread: u64,
    ri_diskio_byteswritten: u64,
}

#[cfg(target_os = "macos")]
extern "C" {
    fn proc_pid_rusage(pid: i32, flavor: i32, buffer: *mut RusageInfoV2) -> i32;
}

/// Returns the true physical memory footprint on macOS (matching Activity Monitor's "Memory" column),
/// excluding shared OS framework pages counted in raw RSS.
#[cfg(target_os = "macos")]
fn macos_phys_footprint_bytes(pid: u32) -> Option<u64> {
    const RUSAGE_INFO_V2: i32 = 2;
    let mut info = std::mem::MaybeUninit::<RusageInfoV2>::zeroed();
    let rc = unsafe { proc_pid_rusage(pid as i32, RUSAGE_INFO_V2, info.as_mut_ptr()) };
    if rc == 0 {
        let val = unsafe { info.assume_init().ri_phys_footprint };
        if val > 0 {
            return Some(val);
        }
    }
    None
}

fn process_memory_bytes(pid: Pid, fallback_rss: u64) -> u64 {
    #[cfg(target_os = "macos")]
    {
        if let Some(fp) = macos_phys_footprint_bytes(pid.as_u32()) {
            return fp;
        }
    }
    #[cfg(not(target_os = "macos"))]
    let _ = pid;
    fallback_rss
}

pub struct ProcessTreeSnapshot {
    pub total_rss_mb: f64,
    pub core_rss_mb: f64,
    pub total_virtual_mb: f64,
    pub total_cpu_percent: f64,
    pub peak_rss_mb: f64,
    pub system_total_ram_mb: f64,
    pub system_used_ram_mb: f64,
    pub cpu_core_count: u32,
    pub uptime_secs: u64,
    pub total_threads: Option<u32>,
    pub processes: Vec<ProcessMetrics>,
    pub history: Vec<MetricsSample>,
}

pub struct MetricsCollector {
    system: System,
    started_at: Instant,
    peak_rss_mb: f64,
    history: VecDeque<MetricsSample>,
}

impl MetricsCollector {
    pub fn new() -> Self {
        let system = System::new_with_specifics(
            RefreshKind::nothing()
                .with_memory(sysinfo::MemoryRefreshKind::everything())
                .with_cpu(sysinfo::CpuRefreshKind::nothing().with_cpu_usage())
                .with_processes(ProcessRefreshKind::nothing().with_memory().with_cpu()),
        );
        Self {
            system,
            started_at: Instant::now(),
            peak_rss_mb: 0.0,
            history: VecDeque::with_capacity(MAX_HISTORY_SAMPLES),
        }
    }

    pub fn sample(&mut self) -> ProcessTreeSnapshot {
        self.system.refresh_memory();
        self.system.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing().with_memory().with_cpu(),
        );

        let root_pid = Pid::from_u32(std::process::id());
        let cpu_cores = self.system.cpus().len().max(1) as f64;

        let mut children_map: HashMap<Pid, Vec<Pid>> = HashMap::new();
        for (&pid, proc_) in self.system.processes() {
            if let Some(parent) = proc_.parent() {
                children_map.entry(parent).or_default().push(pid);
            }
        }

        let mut tree_pids = Vec::new();
        let mut queue = VecDeque::new();
        queue.push_back(root_pid);
        while let Some(pid) = queue.pop_front() {
            tree_pids.push(pid);
            if let Some(children) = children_map.get(&pid) {
                for &child in children {
                    queue.push_back(child);
                }
            }
        }

        let mut processes = Vec::with_capacity(tree_pids.len());
        let mut total_rss = 0.0_f64;
        let mut core_rss = 0.0_f64;
        let mut total_virtual = 0.0_f64;
        let mut total_cpu = 0.0_f64;
        let mut thread_sum: u32 = 0;
        let mut has_thread_info = false;

        for pid in tree_pids {
            let Some(proc_) = self.system.process(pid) else {
                continue;
            };
            let is_root = pid == root_pid;
            let rss_mb = bytes_to_mb(process_memory_bytes(pid, proc_.memory()));
            let virtual_mb = bytes_to_mb(proc_.virtual_memory());
            let cpu_pct = ((proc_.cpu_usage() as f64) / cpu_cores).clamp(0.0, 100.0);
            let name = proc_.name().to_string_lossy().to_string();
            let thread_count = proc_.tasks().map(|t| t.len() as u32);

            if let Some(tc) = thread_count {
                thread_sum = thread_sum.saturating_add(tc);
                has_thread_info = true;
            }

            total_rss += rss_mb;
            if is_root {
                core_rss = rss_mb;
            }
            total_virtual += virtual_mb;
            total_cpu += cpu_pct;

            processes.push(ProcessMetrics {
                pid: pid.as_u32(),
                parent_pid: proc_.parent().map(|p| p.as_u32()),
                role: classify_process_role(is_root, &name).to_string(),
                name,
                rss_mb: round_one(rss_mb),
                virtual_mb: round_one(virtual_mb),
                cpu_percent: round_one(cpu_pct),
                thread_count,
            });
        }

        processes.sort_by(|a, b| {
            let a_core = a.role == "core";
            let b_core = b.role == "core";
            b_core.cmp(&a_core).then_with(|| {
                b.rss_mb
                    .partial_cmp(&a.rss_mb)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
        });

        let total_rss_rounded = round_one(total_rss);
        let core_rss_rounded = round_one(core_rss);
        let total_cpu_rounded = round_one(total_cpu.clamp(0.0, 100.0));
        if total_rss_rounded > self.peak_rss_mb {
            self.peak_rss_mb = total_rss_rounded;
        }

        let now_ms = Utc::now().timestamp_millis();
        push_sample(
            &mut self.history,
            MetricsSample {
                timestamp_ms: now_ms,
                total_rss_mb: total_rss_rounded,
                core_rss_mb: core_rss_rounded,
                cpu_percent: total_cpu_rounded,
            },
        );

        ProcessTreeSnapshot {
            total_rss_mb: total_rss_rounded,
            core_rss_mb: core_rss_rounded,
            total_virtual_mb: round_one(total_virtual),
            total_cpu_percent: total_cpu_rounded,
            peak_rss_mb: self.peak_rss_mb,
            system_total_ram_mb: round_one(bytes_to_mb(self.system.total_memory())),
            system_used_ram_mb: round_one(bytes_to_mb(self.system.used_memory())),
            cpu_core_count: self.system.cpus().len().max(1) as u32,
            uptime_secs: self.started_at.elapsed().as_secs(),
            total_threads: if has_thread_info {
                Some(thread_sum)
            } else {
                None
            },
            processes,
            history: self.history.iter().cloned().collect(),
        }
    }
}

impl Default for MetricsCollector {
    fn default() -> Self {
        Self::new()
    }
}

fn push_sample(history: &mut VecDeque<MetricsSample>, sample: MetricsSample) {
    if let Some(last) = history.back() {
        if sample.timestamp_ms.saturating_sub(last.timestamp_ms) < MIN_SAMPLE_INTERVAL_MS {
            return;
        }
    }
    if history.len() >= MAX_HISTORY_SAMPLES {
        history.pop_front();
    }
    history.push_back(sample);
}

fn bytes_to_mb(bytes: u64) -> f64 {
    (bytes as f64) / (1024.0 * 1024.0)
}

fn round_one(value: f64) -> f64 {
    (value * 10.0).round() / 10.0
}

pub fn classify_process_role(is_root: bool, name: &str) -> &'static str {
    if is_root {
        return "core";
    }
    let lower = name.to_ascii_lowercase();
    if lower.contains("networking") || lower.contains("network") {
        "webview_network"
    } else if lower.contains("gpu") {
        "webview_gpu"
    } else if lower.contains("webcontent")
        || lower.contains("webkitwebprocess")
        || lower.contains("webview")
        || lower.contains("renderer")
    {
        "webview_renderer"
    } else {
        "helper"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_process_roles() {
        assert_eq!(classify_process_role(true, "slacklite"), "core");
        assert_eq!(
            classify_process_role(false, "com.apple.WebKit.WebContent"),
            "webview_renderer"
        );
        assert_eq!(
            classify_process_role(false, "com.apple.WebKit.Networking"),
            "webview_network"
        );
        assert_eq!(
            classify_process_role(false, "com.apple.WebKit.GPU"),
            "webview_gpu"
        );
        assert_eq!(
            classify_process_role(false, "msedgewebview2.exe"),
            "webview_renderer"
        );
        assert_eq!(classify_process_role(false, "other-helper"), "helper");
    }

    #[test]
    fn caps_history_ring_buffer_at_max_samples() {
        let mut history = VecDeque::new();
        for i in 0..80 {
            push_sample(
                &mut history,
                MetricsSample {
                    timestamp_ms: i * 1_000,
                    total_rss_mb: 50.0,
                    core_rss_mb: 20.0,
                    cpu_percent: 1.0,
                },
            );
        }
        assert_eq!(history.len(), MAX_HISTORY_SAMPLES);
        assert_eq!(history.front().unwrap().timestamp_ms, 20_000);
        assert_eq!(history.back().unwrap().timestamp_ms, 79_000);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn reads_macos_phys_footprint_for_current_process() {
        let fp = macos_phys_footprint_bytes(std::process::id());
        assert!(fp.is_some_and(|b| b > 0));
    }
}
