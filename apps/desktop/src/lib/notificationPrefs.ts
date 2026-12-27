import { isDndScheduleQuietNow, loadDndSchedule } from "./dndSchedule";

export type NotificationMode = "all" | "mentions_and_dms" | "off";
export type ChannelNotificationOverride = "default" | "all" | "mentions" | "nothing";

export interface NotificationPrefs {
  mode: NotificationMode;
  sound: boolean;
}

const PREFS_KEY = "slacklite:notification-prefs";
const CHANNEL_OVERRIDES_PREFIX = "slacklite:channel-notif-overrides:";
const DEFAULT_PREFS: NotificationPrefs = { mode: "mentions_and_dms", sound: true };

export function getNotificationPrefs(): NotificationPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    const mode: NotificationMode =
      parsed.mode === "all" || parsed.mode === "mentions_and_dms" || parsed.mode === "off"
        ? parsed.mode
        : DEFAULT_PREFS.mode;
    return {
      mode,
      sound: typeof parsed.sound === "boolean" ? parsed.sound : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors.
  }
}

function readOverridesMap(workspaceId: string): Record<string, ChannelNotificationOverride> {
  if (typeof window === "undefined" || !workspaceId) return {};
  try {
    const raw = window.localStorage.getItem(`${CHANNEL_OVERRIDES_PREFIX}${workspaceId}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ChannelNotificationOverride>;
  } catch {
    return {};
  }
}

export function getChannelNotificationOverride(
  workspaceId: string,
  channelId: string,
): ChannelNotificationOverride {
  const val = readOverridesMap(workspaceId)[channelId];
  return val === "all" || val === "mentions" || val === "nothing" ? val : "default";
}

export function setChannelNotificationOverride(
  workspaceId: string,
  channelId: string,
  override: ChannelNotificationOverride,
): void {
  if (typeof window === "undefined" || !workspaceId) return;
  try {
    const map = readOverridesMap(workspaceId);
    if (override === "default") delete map[channelId];
    else map[channelId] = override;
    window.localStorage.setItem(`${CHANNEL_OVERRIDES_PREFIX}${workspaceId}`, JSON.stringify(map));
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Resolves whether a desktop notification should fire for a message,
 * respecting global Off, channel Mute, and per-channel notification overrides.
 */
export function shouldDeliverChannelNotification(params: {
  globalMode: NotificationMode;
  override: ChannelNotificationOverride;
  isMuted: boolean;
  isDm: boolean;
  mentionsSelf: boolean;
  matchesKeyword?: boolean;
  threadFollow?: "following" | "unfollowed" | null;
  dndQuiet?: boolean;
}): boolean {
  const {
    globalMode,
    override,
    isMuted,
    isDm,
    mentionsSelf,
    matchesKeyword = false,
    threadFollow,
  } = params;
  const dndQuiet = params.dndQuiet ?? isDndScheduleQuietNow(loadDndSchedule());
  if (globalMode === "off" || isMuted || dndQuiet) return false;
  if (threadFollow === "unfollowed") return false;
  if (threadFollow === "following") return true;
  if (override === "nothing") return false;
  if (override === "all") return true;
  if (override === "mentions") return isDm || mentionsSelf || matchesKeyword;
  return globalMode === "all" ? true : isDm || mentionsSelf || matchesKeyword;
}
