import { create } from "zustand";

export type ThreadFollowStatus = "following" | "unfollowed";

const STORAGE_PREFIX = "slacklite:thread-follow:";

function makeThreadKey(channelId: string, threadTs: string): string {
  return `${channelId}:${threadTs}`;
}

function readWorkspaceFollowMap(workspaceId: string): Record<string, ThreadFollowStatus> {
  if (typeof window === "undefined" || !workspaceId) return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${workspaceId}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ThreadFollowStatus>;
  } catch {
    return {};
  }
}

function writeWorkspaceFollowMap(
  workspaceId: string,
  map: Record<string, ThreadFollowStatus>,
): void {
  if (typeof window === "undefined" || !workspaceId) return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${workspaceId}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors.
  }
}

interface ThreadFollowStore {
  byWorkspace: Record<string, Record<string, ThreadFollowStatus>>;
  getOverride: (workspaceId: string, channelId: string, threadTs: string) => ThreadFollowStatus | null;
  setFollow: (workspaceId: string, channelId: string, threadTs: string, follow: boolean) => void;
  toggleFollow: (
    workspaceId: string,
    channelId: string,
    threadTs: string,
    defaultFollowed: boolean,
  ) => boolean;
}

export const useThreadFollowStore = create<ThreadFollowStore>((set, get) => ({
  byWorkspace: {},

  getOverride: (workspaceId, channelId, threadTs) => {
    if (!workspaceId || !channelId || !threadTs) return null;
    const cached = get().byWorkspace[workspaceId] ?? readWorkspaceFollowMap(workspaceId);
    return cached[makeThreadKey(channelId, threadTs)] ?? null;
  },

  setFollow: (workspaceId, channelId, threadTs, follow) => {
    if (!workspaceId || !channelId || !threadTs) return;
    const existing = get().byWorkspace[workspaceId] ?? readWorkspaceFollowMap(workspaceId);
    const nextMap: Record<string, ThreadFollowStatus> = {
      ...existing,
      [makeThreadKey(channelId, threadTs)]: follow ? "following" : "unfollowed",
    };
    writeWorkspaceFollowMap(workspaceId, nextMap);
    set((s) => ({ byWorkspace: { ...s.byWorkspace, [workspaceId]: nextMap } }));
  },

  toggleFollow: (workspaceId, channelId, threadTs, defaultFollowed) => {
    const current = get().getOverride(workspaceId, channelId, threadTs);
    const currentlyFollowed = current ? current === "following" : defaultFollowed;
    const next = !currentlyFollowed;
    get().setFollow(workspaceId, channelId, threadTs, next);
    return next;
  },
}));

/** Resolves whether a thread is currently followed given explicit user override + participation default. */
export function resolveThreadFollowed(
  override: ThreadFollowStatus | null | undefined,
  defaultFollowed: boolean,
): boolean {
  if (override === "following") return true;
  if (override === "unfollowed") return false;
  return defaultFollowed;
}
