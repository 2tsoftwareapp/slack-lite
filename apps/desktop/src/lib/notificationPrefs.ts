export type NotificationMode = "all" | "mentions_and_dms" | "off";

export interface NotificationPrefs {
  mode: NotificationMode;
  sound: boolean;
}

const PREFS_KEY = "slacklite:notification-prefs";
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
