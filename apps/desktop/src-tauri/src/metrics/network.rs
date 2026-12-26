use std::sync::atomic::{AtomicU64, Ordering};

use chrono::Utc;

use crate::models::NetworkMetrics;

pub static NETWORK_TELEMETRY: NetworkTelemetry = NetworkTelemetry::new();

pub struct NetworkTelemetry {
    total_requests: AtomicU64,
    failed_requests: AtomicU64,
    rate_limited_count: AtomicU64,
    bytes_received: AtomicU64,
    bytes_sent: AtomicU64,
    in_flight_requests: AtomicU64,
    last_latency_ms: AtomicU64,
    last_sync_at_ms: AtomicU64,
}

pub struct InFlightGuard<'a> {
    telemetry: &'a NetworkTelemetry,
}

impl Drop for InFlightGuard<'_> {
    fn drop(&mut self) {
        self.telemetry
            .in_flight_requests
            .fetch_sub(1, Ordering::Relaxed);
    }
}

impl NetworkTelemetry {
    pub const fn new() -> Self {
        Self {
            total_requests: AtomicU64::new(0),
            failed_requests: AtomicU64::new(0),
            rate_limited_count: AtomicU64::new(0),
            bytes_received: AtomicU64::new(0),
            bytes_sent: AtomicU64::new(0),
            in_flight_requests: AtomicU64::new(0),
            last_latency_ms: AtomicU64::new(0),
            last_sync_at_ms: AtomicU64::new(0),
        }
    }

    pub fn begin_request(&self) -> InFlightGuard<'_> {
        self.total_requests.fetch_add(1, Ordering::Relaxed);
        self.in_flight_requests.fetch_add(1, Ordering::Relaxed);
        InFlightGuard { telemetry: self }
    }

    pub fn record_success(&self, bytes_sent: u64, bytes_received: u64, latency_ms: u64) {
        self.bytes_sent.fetch_add(bytes_sent, Ordering::Relaxed);
        self.bytes_received
            .fetch_add(bytes_received, Ordering::Relaxed);
        self.last_latency_ms
            .store(latency_ms.max(1), Ordering::Relaxed);
        self.last_sync_at_ms.store(
            Utc::now().timestamp_millis().max(0) as u64,
            Ordering::Relaxed,
        );
    }

    pub fn record_failure(&self, bytes_sent: u64, latency_ms: u64) {
        self.failed_requests.fetch_add(1, Ordering::Relaxed);
        self.bytes_sent.fetch_add(bytes_sent, Ordering::Relaxed);
        self.last_latency_ms
            .store(latency_ms.max(1), Ordering::Relaxed);
    }

    pub fn record_rate_limit(&self) {
        self.rate_limited_count.fetch_add(1, Ordering::Relaxed);
    }

    pub fn snapshot(&self) -> NetworkMetrics {
        let last_latency = self.last_latency_ms.load(Ordering::Relaxed);
        let last_sync = self.last_sync_at_ms.load(Ordering::Relaxed);
        NetworkMetrics {
            total_requests: self.total_requests.load(Ordering::Relaxed),
            failed_requests: self.failed_requests.load(Ordering::Relaxed),
            rate_limited_count: self.rate_limited_count.load(Ordering::Relaxed),
            bytes_received: self.bytes_received.load(Ordering::Relaxed),
            bytes_sent: self.bytes_sent.load(Ordering::Relaxed),
            in_flight_requests: self.in_flight_requests.load(Ordering::Relaxed),
            last_latency_ms: if last_latency > 0 {
                Some(last_latency)
            } else {
                None
            },
            last_sync_at_ms: if last_sync > 0 {
                Some(last_sync as i64)
            } else {
                None
            },
        }
    }
}

impl Default for NetworkTelemetry {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tracks_in_flight_and_totals_accurately() {
        let t = NetworkTelemetry::new();
        {
            let _guard = t.begin_request();
            assert_eq!(t.snapshot().in_flight_requests, 1);
            t.record_success(128, 2048, 42);
        }
        let snap = t.snapshot();
        assert_eq!(snap.in_flight_requests, 0);
        assert_eq!(snap.total_requests, 1);
        assert_eq!(snap.bytes_sent, 128);
        assert_eq!(snap.bytes_received, 2048);
        assert_eq!(snap.last_latency_ms, Some(42));
        assert!(snap.last_sync_at_ms.is_some());

        t.record_rate_limit();
        t.record_failure(64, 15);
        let snap2 = t.snapshot();
        assert_eq!(snap2.rate_limited_count, 1);
        assert_eq!(snap2.failed_requests, 1);
        assert_eq!(snap2.bytes_sent, 192);
    }
}
