import { create } from "zustand";
import type { Message, SavedLaterItem, SavedLaterState } from "@/types";

export interface LaterMetaOverride {
  state?: SavedLaterState;
  dateDue?: number | null;
  dateCompleted?: number | null;
  deleted?: boolean;
}

const STORAGE_PREFIX = "slacklite:later-meta:";

export function makeLaterKey(channelId: string, ts: string): string {
  return `${channelId}:${ts}`;
}

function readMetaMap(workspaceId: string): Record<string, LaterMetaOverride> {
  if (typeof window === "undefined" || !workspaceId) return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${workspaceId}`);
    return raw ? (JSON.parse(raw) as Record<string, LaterMetaOverride>) : {};
  } catch {
    return {};
  }
}

function writeMetaMap(workspaceId: string, map: Record<string, LaterMetaOverride>): void {
  if (typeof window === "undefined" || !workspaceId) return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${workspaceId}`, JSON.stringify(map));
  } catch {
    // Ignore storage errors.
  }
}

interface LaterStore {
  overridesByWorkspace: Record<string, Record<string, LaterMetaOverride>>;
  getWorkspaceOverrides: (workspaceId: string) => Record<string, LaterMetaOverride>;
  patchItem: (workspaceId: string, channelId: string, ts: string, patch: LaterMetaOverride) => void;
}

export const useLaterStore = create<LaterStore>((set, get) => ({
  overridesByWorkspace: {},

  getWorkspaceOverrides: (workspaceId) => {
    if (!workspaceId) return {};
    return get().overridesByWorkspace[workspaceId] ?? readMetaMap(workspaceId);
  },

  patchItem: (workspaceId, channelId, ts, patch) => {
    if (!workspaceId || !channelId || !ts) return;
    const key = makeLaterKey(channelId, ts);
    const current = get().overridesByWorkspace[workspaceId] ?? readMetaMap(workspaceId);
    const nextMap: Record<string, LaterMetaOverride> = {
      ...current,
      [key]: { ...(current[key] ?? {}), ...patch },
    };
    writeMetaMap(workspaceId, nextMap);
    set((s) => ({ overridesByWorkspace: { ...s.overridesByWorkspace, [workspaceId]: nextMap } }));
  },
}));

/** Merges remote Slack Later items with local saved messages and local state/due-date overrides. */
export function mergeLaterItems(
  workspaceId: string,
  remote: SavedLaterItem[],
  localSaved: Message[],
  overrides: Record<string, LaterMetaOverride>,
): SavedLaterItem[] {
  const byKey = new Map<string, SavedLaterItem>();

  for (const item of remote) {
    byKey.set(makeLaterKey(item.channelId, item.ts), { ...item });
  }

  for (const msg of localSaved) {
    const key = makeLaterKey(msg.channelId, msg.ts);
    const existing = byKey.get(key);
    if (existing) {
      if (!existing.message) existing.message = msg;
    } else {
      byKey.set(key, {
        workspaceId,
        channelId: msg.channelId,
        ts: msg.ts,
        state: "in_progress",
        dateCreated: msg.createdAt || Math.floor(Date.now() / 1000),
        dateDue: null,
        dateCompleted: null,
        message: msg,
      });
    }
  }

  const merged: SavedLaterItem[] = [];
  for (const [key, item] of byKey.entries()) {
    const ov = overrides[key];
    if (ov?.deleted) continue;
    merged.push({
      ...item,
      state: ov?.state ?? item.state,
      dateDue: ov && "dateDue" in ov ? (ov.dateDue ?? null) : item.dateDue,
      dateCompleted: ov && "dateCompleted" in ov ? (ov.dateCompleted ?? null) : item.dateCompleted,
    });
  }

  return merged.sort((a, b) => b.dateCreated - a.dateCreated);
}

export interface LaterDuePreset {
  id: string;
  label: string;
  computeUnixSecs: (nowMs?: number) => number;
}

export const LATER_DUE_PRESETS: ReadonlyArray<LaterDuePreset> = [
  {
    id: "20m",
    label: "In 20 minutes",
    computeUnixSecs: (now = Date.now()) => Math.floor(now / 1000) + 20 * 60,
  },
  {
    id: "1h",
    label: "In 1 hour",
    computeUnixSecs: (now = Date.now()) => Math.floor(now / 1000) + 3600,
  },
  {
    id: "3h",
    label: "In 3 hours",
    computeUnixSecs: (now = Date.now()) => Math.floor(now / 1000) + 3 * 3600,
  },
  {
    id: "tomorrow",
    label: "Tomorrow at 9:00 AM",
    computeUnixSecs: (now = Date.now()) => {
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return Math.floor(d.getTime() / 1000);
    },
  },
  {
    id: "next_week",
    label: "Next Monday at 9:00 AM",
    computeUnixSecs: (now = Date.now()) => {
      const d = new Date(now);
      const daysUntilMon = (8 - d.getDay()) % 7 || 7;
      d.setDate(d.getDate() + daysUntilMon);
      d.setHours(9, 0, 0, 0);
      return Math.floor(d.getTime() / 1000);
    },
  },
];

export function formatLaterDueDate(
  dateDueSecs: number,
  nowMs = Date.now(),
): { label: string; overdue: boolean } {
  const dueMs = dateDueSecs * 1000;
  const overdue = dueMs < nowMs;
  const d = new Date(dueMs);
  const formatted = d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return {
    label: overdue ? `Overdue · ${formatted}` : `Due ${formatted}`,
    overdue,
  };
}
