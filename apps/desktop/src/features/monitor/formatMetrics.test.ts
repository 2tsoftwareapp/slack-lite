import { describe, expect, test } from "bun:test";
import type { DetailedMetrics } from "@/types";
import {
  buildDiagnosticsJson,
  formatBytes,
  formatRelativeMs,
  formatRoleLabel,
  formatUptime,
} from "./formatMetrics";

describe("formatMetrics", () => {
  test("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  test("formats uptime durations", () => {
    expect(formatUptime(45)).toBe("45s");
    expect(formatUptime(125)).toBe("2m 5s");
    expect(formatUptime(7320)).toBe("2h 2m");
  });

  test("formats relative timestamps", () => {
    expect(formatRelativeMs(null, 10_000)).toBe("Never");
    expect(formatRelativeMs(8_000, 10_000)).toBe("Just now");
    expect(formatRelativeMs(0, 35_000)).toBe("35s ago");
    expect(formatRelativeMs(0, 180_000)).toBe("3m ago");
  });

  test("maps process roles to readable labels", () => {
    expect(formatRoleLabel("core")).toBe("Rust core");
    expect(formatRoleLabel("webview_renderer")).toBe("WebView renderer");
    expect(formatRoleLabel("webview_network")).toBe("WebView network");
    expect(formatRoleLabel("webview_gpu")).toBe("WebView GPU");
    expect(formatRoleLabel("helper")).toBe("Helper");
  });

  test("builds redacted diagnostics json without leaking process names or paths", () => {
    const sample: DetailedMetrics = {
      summary: {
        rssMb: 88.2,
        coreRssMb: 22.1,
        virtualMb: 410.0,
        cpuPercent: 1.4,
        targetMb: 200,
        workspaceCount: 1,
        conversationCount: 12,
        cachedMessageCount: 500,
        providerMode: "browser_session",
      },
      peakRssMb: 94.0,
      systemTotalRamMb: 16384,
      systemUsedRamMb: 9200,
      cpuCoreCount: 8,
      uptimeSecs: 600,
      totalThreads: 14,
      processes: [
        {
          pid: 1234,
          parentPid: null,
          name: "slacklite",
          role: "core",
          rssMb: 22.1,
          virtualMb: 100,
          cpuPercent: 0.4,
          threadCount: 10,
        },
      ],
      storage: {
        dbBytes: 102400,
        walBytes: 4096,
        shmBytes: 32768,
        downloadsBytes: 0,
        ftsEnabled: true,
        workspaceCount: 1,
        conversationCount: 12,
        cachedMessageCount: 500,
      },
      network: {
        totalRequests: 10,
        failedRequests: 0,
        rateLimitedCount: 0,
        bytesReceived: 50000,
        bytesSent: 2000,
        inFlightRequests: 0,
        lastLatencyMs: 85,
        lastSyncAtMs: 1_700_000_000_000,
      },
      history: [],
    };
    const json = buildDiagnosticsJson(sample, {
      activeCalls: 0,
      totalCalls: 15,
      failedCalls: 0,
      avgLatencyMs: 6,
      slowestCommand: "get_messages",
      slowestLatencyMs: 31,
    });
    const parsed = JSON.parse(json);
    expect(parsed.summary.rssMb).toBe(88.2);
    expect(parsed.processes[0].pid).toBeUndefined();
    expect(parsed.ipc.slowestCommand).toBe("get_messages");
  });
});
