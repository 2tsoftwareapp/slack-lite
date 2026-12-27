import type {
  ClearCacheResult,
  DetailedMetrics,
  RuntimeMetrics,
  StorageBreakdown,
  StorageMetrics,
} from "@/types";
import { invokeRust } from "./invoke";

export const metricsApi = {
  getRuntimeMetrics: () =>
    invokeRust<RuntimeMetrics>("get_runtime_metrics", undefined, { silent: true }),

  getDetailedMetrics: () =>
    invokeRust<DetailedMetrics>("get_detailed_metrics", undefined, { silent: true }),

  optimizeLocalDb: () => invokeRust<StorageMetrics>("optimize_local_db"),

  getStorageBreakdown: () =>
    invokeRust<StorageBreakdown>("get_storage_breakdown", undefined, { silent: true }),

  clearLocalCache: (clearDownloads: boolean, maxCacheMb: number | null) =>
    invokeRust<ClearCacheResult>("clear_local_cache", { clearDownloads, maxCacheMb }),
};
