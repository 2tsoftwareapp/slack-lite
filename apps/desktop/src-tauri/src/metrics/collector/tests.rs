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

#[cfg(target_os = "linux")]
#[test]
fn excludes_threads_from_the_process_tree() {
    let (stop, wait) = std::sync::mpsc::channel::<()>();
    let worker = std::thread::spawn(move || wait.recv());

    let snapshot = MetricsCollector::new().sample();

    let own_threads: Vec<u32> = std::fs::read_dir("/proc/self/task")
        .unwrap()
        .filter_map(|entry| entry.ok()?.file_name().to_str()?.parse().ok())
        .filter(|&tid| tid != std::process::id())
        .collect();
    assert!(!own_threads.is_empty());
    assert!(snapshot
        .processes
        .iter()
        .all(|p| !own_threads.contains(&p.pid)));

    drop(stop);
    let _ = worker.join();
}
