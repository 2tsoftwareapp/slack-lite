import type { UnlistenFn } from "@tauri-apps/api/event";
import type {
  AutostartState,
  DeepLinkTarget,
  NotificationJumpTarget,
  UpdateCheckResult,
  UpdateProgressEvent,
} from "@/types";
import { safeListen } from "./events";
import { invokeRust } from "./invoke";

export const desktopApi = {
  sendDesktopNotification: (
    title: string,
    body: string,
    subtitle?: string | null,
    sound = true,
    target?: NotificationJumpTarget | null,
  ) =>
    invokeRust<void>(
      "send_desktop_notification",
      { title, body, subtitle: subtitle ?? null, sound, target: target ?? null },
      { silent: true },
    ),

  focusMainWindow: () => invokeRust<void>("focus_main_window", undefined, { silent: true }),

  updateTrayState: (
    unreadCount: number,
    hasUnreads: boolean,
    dndActive: boolean,
    showDockBadge = true,
  ) =>
    invokeRust<void>(
      "update_tray_state",
      { unreadCount, hasUnreads, dndActive, showDockBadge },
      { silent: true },
    ),

  setMinimizeToTray: (enabled: boolean) =>
    invokeRust<void>("set_minimize_to_tray", { enabled }, { silent: true }),

  getAutostartState: () =>
    invokeRust<AutostartState>("get_autostart_state", undefined, { silent: true }),

  setAutostart: (enabled: boolean, startMinimized: boolean) =>
    invokeRust<AutostartState>("set_autostart", { enabled, startMinimized }),

  takePendingDeepLink: () =>
    invokeRust<DeepLinkTarget | null>("take_pending_deep_link", undefined, { silent: true }),

  parseDeepLinkUrl: (url: string) => invokeRust<DeepLinkTarget>("parse_deep_link_url", { url }),

  checkForUpdates: () => invokeRust<UpdateCheckResult>("check_for_updates"),

  installUpdate: () => invokeRust<void>("install_update"),

  onNotificationClick: (cb: (target: NotificationJumpTarget) => void): Promise<UnlistenFn> =>
    safeListen<NotificationJumpTarget>("slack:notification-click", cb),

  onTrayAction: (
    cb: (action: "open_status" | "dnd_1h" | "dnd_resume" | "deep_link") => void,
  ): Promise<UnlistenFn> =>
    safeListen<"open_status" | "dnd_1h" | "dnd_resume" | "deep_link">("slack:tray-action", cb),

  onUpdateProgress: (cb: (progress: UpdateProgressEvent) => void): Promise<UnlistenFn> =>
    safeListen<UpdateProgressEvent>("slack:update-progress", cb),
};
