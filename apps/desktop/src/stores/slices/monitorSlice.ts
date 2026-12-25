import { idleState, runAsyncAction } from "@/lib/asyncState";
import { tauriApi } from "@/services/tauri";
import type { AppSliceCreator, MonitorSlice } from "./types";

export const createMonitorSlice: AppSliceCreator<MonitorSlice> = (set, get) => ({
  detailedMetrics: null,
  monitorReq: idleState(),
  optimizeDbReq: idleState(),
  monitorPaused: false,
  monitorIntervalMs: 2000,

  setMonitorPaused: (paused) => set({ monitorPaused: paused }),

  setMonitorIntervalMs: (intervalMs) => set({ monitorIntervalMs: intervalMs }),

  refreshDetailedMetrics: async () => {
    await runAsyncAction({
      key: "monitor:detailed",
      mode: "drop",
      timeoutMs: 8_000,
      onStart: (monitorReq) => set({ monitorReq }),
      task: () => tauriApi.getDetailedMetrics(),
      onSuccess: (detailedMetrics, monitorReq) => {
        set({
          detailedMetrics,
          metrics: detailedMetrics.summary,
          monitorReq,
        });
      },
      onError: (_err, monitorReq) => set({ monitorReq }),
    });
  },

  optimizeLocalDb: async () => {
    await runAsyncAction({
      key: "monitor:optimize-db",
      mode: "drop",
      timeoutMs: 30_000,
      onStart: (optimizeDbReq) => set({ optimizeDbReq }),
      task: () => tauriApi.optimizeLocalDb(),
      onSuccess: (storage, optimizeDbReq) => {
        const current = get().detailedMetrics;
        set({
          optimizeDbReq,
          ...(current
            ? {
                detailedMetrics: {
                  ...current,
                  storage,
                },
              }
            : {}),
        });
      },
      onError: (_err, optimizeDbReq) => set({ optimizeDbReq }),
    });
  },
});
