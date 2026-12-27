import type { Conversation } from "@/types";

export interface TrayPrefs {
  minimizeToTray: boolean;
  showDockBadge: boolean;
}

const TRAY_PREFS_KEY = "slacklite:tray-prefs";
const DEFAULT_TRAY_PREFS: TrayPrefs = { minimizeToTray: true, showDockBadge: true };

export function loadTrayPrefs(): TrayPrefs {
  if (typeof window === "undefined") return DEFAULT_TRAY_PREFS;
  try {
    const raw = window.localStorage.getItem(TRAY_PREFS_KEY);
    if (!raw) return DEFAULT_TRAY_PREFS;
    const parsed = JSON.parse(raw) as Partial<TrayPrefs>;
    return {
      minimizeToTray:
        typeof parsed.minimizeToTray === "boolean"
          ? parsed.minimizeToTray
          : DEFAULT_TRAY_PREFS.minimizeToTray,
      showDockBadge:
        typeof parsed.showDockBadge === "boolean"
          ? parsed.showDockBadge
          : DEFAULT_TRAY_PREFS.showDockBadge,
    };
  } catch {
    return DEFAULT_TRAY_PREFS;
  }
}

export function saveTrayPrefs(prefs: TrayPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TRAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors.
  }
}

export function formatWindowBadgeTitle(
  unreadCount: number,
  hasUnreads: boolean,
  showDockBadge: boolean,
): string {
  if (!showDockBadge) return "Slack Lite";
  if (unreadCount > 0) return `(${unreadCount > 99 ? "99+" : unreadCount}) Slack Lite`;
  if (hasUnreads) return "• Slack Lite";
  return "Slack Lite";
}

export function computeTrayUnreadSummary(
  conversations: Conversation[],
  mutedIds: ReadonlySet<string>,
): { unreadCount: number; hasUnreads: boolean } {
  let unreadCount = 0;
  let hasUnreads = false;
  for (const conv of conversations) {
    if (conv.isArchived || mutedIds.has(conv.id)) continue;
    if (conv.mentionCount > 0) unreadCount += conv.mentionCount;
    if (conv.hasUnreads || conv.mentionCount > 0) hasUnreads = true;
  }
  return { unreadCount, hasUnreads };
}
