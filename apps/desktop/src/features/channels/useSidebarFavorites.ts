import { useCallback, useEffect, useState } from "react";

const FAVORITES_KEY_PREFIX = "slacklite:starred:";
const SIDEBAR_WIDTH_KEY = "slacklite:sidebar-width";

export const MIN_SIDEBAR_WIDTH = 216;
export const MAX_SIDEBAR_WIDTH = 360;
export const DEFAULT_SIDEBAR_WIDTH = 260;

function readFavorites(workspaceId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${FAVORITES_KEY_PREFIX}${workspaceId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function useSidebarFavorites(workspaceId: string | null) {
  const [starredIds, setStarredIds] = useState<string[]>(() =>
    workspaceId ? readFavorites(workspaceId) : [],
  );

  useEffect(() => {
    setStarredIds(workspaceId ? readFavorites(workspaceId) : []);
  }, [workspaceId]);

  const toggleStar = useCallback(
    (channelId: string) => {
      if (!workspaceId) return;
      setStarredIds((prev) => {
        const next = prev.includes(channelId)
          ? prev.filter((id) => id !== channelId)
          : [...prev, channelId];
        try {
          window.localStorage.setItem(
            `${FAVORITES_KEY_PREFIX}${workspaceId}`,
            JSON.stringify(next),
          );
        } catch {
          // Ignore storage errors.
        }
        return next;
      });
    },
    [workspaceId],
  );

  return { starredIds, toggleStar };
}

export function useSidebarWidth() {
  const [width, setWidth] = useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_SIDEBAR_WIDTH;
    const saved = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
      return saved;
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });

  const updateWidth = useCallback((nextWidth: number) => {
    const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, Math.round(nextWidth)));
    setWidth(clamped);
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  return { width, updateWidth };
}
