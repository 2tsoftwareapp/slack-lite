export interface RuntimeMetrics {
  rssMb: number;
  coreRssMb: number;
  virtualMb: number;
  cpuPercent: number;
  targetMb: number;
  workspaceCount: number;
  conversationCount: number;
  cachedMessageCount: number;
  providerMode: "browser_session" | "official_oauth";
}

export type ProcessRole =
  | "core"
  | "webview_renderer"
  | "webview_network"
  | "webview_gpu"
  | "helper";

export interface ProcessMetrics {
  pid: number;
  parentPid: number | null;
  name: string;
  role: ProcessRole;
  rssMb: number;
  virtualMb: number;
  cpuPercent: number;
  threadCount: number | null;
}

export interface StorageMetrics {
  dbBytes: number;
  walBytes: number;
  shmBytes: number;
  downloadsBytes: number;
  ftsEnabled: boolean;
  workspaceCount: number;
  conversationCount: number;
  cachedMessageCount: number;
}

export interface NetworkMetrics {
  totalRequests: number;
  failedRequests: number;
  rateLimitedCount: number;
  bytesReceived: number;
  bytesSent: number;
  inFlightRequests: number;
  lastLatencyMs: number | null;
  lastSyncAtMs: number | null;
}

export interface MetricsSample {
  timestampMs: number;
  totalRssMb: number;
  coreRssMb: number;
  cpuPercent: number;
}

export interface DetailedMetrics {
  summary: RuntimeMetrics;
  peakRssMb: number;
  systemTotalRamMb: number;
  systemUsedRamMb: number;
  cpuCoreCount: number;
  uptimeSecs: number;
  totalThreads: number | null;
  processes: ProcessMetrics[];
  storage: StorageMetrics;
  network: NetworkMetrics;
  history: MetricsSample[];
}

export interface WorkspaceStorageBreakdown {
  workspaceId: string;
  workspaceName: string;
  conversationCount: number;
  messageCount: number;
  estimatedBytes: number;
}

export interface StorageBreakdown {
  dbBytes: number;
  walBytes: number;
  downloadsBytes: number;
  workspaces: WorkspaceStorageBreakdown[];
}

export interface ClearCacheResult {
  freedBytes: number;
  deletedFiles: number;
  storage: StorageMetrics;
}
