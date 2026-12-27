import { create } from "zustand";
import { tauriApi } from "@/services/tauri";
import type { NotificationJumpTarget } from "@/types";

export interface NotificationToastItem {
  id: string;
  title: string;
  body: string;
  subtitle: string | null;
  target: NotificationJumpTarget | null;
  createdAt: number;
}

interface NotificationToastState {
  toasts: NotificationToastItem[];
  push: (item: Omit<NotificationToastItem, "id" | "createdAt">) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

const MAX_TOASTS = 3;
let toastSeq = 0;

export const useNotificationToastStore = create<NotificationToastState>((set) => ({
  toasts: [],
  push: (item) => {
    const id = `notif-${++toastSeq}`;
    set((state) => ({
      toasts: [...state.toasts, { ...item, id, createdAt: Date.now() }].slice(-MAX_TOASTS),
    }));
    return id;
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  clear: () => set({ toasts: [] }),
}));

export interface NotificationNavigator {
  activeWorkspaceId: string | null;
  setActivePanel: (panel: "messages") => void;
  setRailView: (view: "home") => void;
  setHomeSubView: (view: "channel") => void;
  setSearchOpen: (open: boolean) => void;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  selectChannel: (channelId: string, forceRefresh?: boolean) => Promise<void>;
  openSearchHit: (channelId: string, ts: string, threadTs?: string | null) => Promise<void>;
}

/**
 * Jumps directly to the workspace, channel, and specific message/thread from a clicked notification.
 */
export async function jumpToNotificationTarget(
  target: NotificationJumpTarget,
  nav: NotificationNavigator,
): Promise<void> {
  nav.setActivePanel("messages");
  nav.setRailView("home");
  nav.setHomeSubView("channel");
  nav.setSearchOpen(false);

  if (target.workspaceId && target.workspaceId !== nav.activeWorkspaceId) {
    await nav.selectWorkspace(target.workspaceId);
  }
  if (target.ts) {
    await nav.openSearchHit(target.channelId, target.ts, target.threadTs);
  } else if (target.channelId) {
    await nav.selectChannel(target.channelId, false);
  }
}

/**
 * Dispatches both a clickable in-app notification toast and the native OS notification
 * (plus Web Notification click handler when permitted) carrying the jump target.
 */
export function dispatchClickableNotification(params: {
  title: string;
  body: string;
  subtitle?: string | null;
  sound?: boolean;
  target?: NotificationJumpTarget | null;
  onJump?: (target: NotificationJumpTarget) => void;
}): void {
  const subtitle = params.subtitle ?? null;
  const target = params.target ?? null;

  useNotificationToastStore.getState().push({
    title: params.title,
    body: params.body,
    subtitle,
    target,
  });

  if (
    target &&
    typeof window !== "undefined" &&
    "Notification" in window &&
    window.Notification.permission === "granted"
  ) {
    try {
      const n = new window.Notification(params.title, {
        body: subtitle ? `${subtitle} — ${params.body}` : params.body,
      });
      n.onclick = () => {
        window.focus();
        void tauriApi.focusMainWindow().catch(() => {});
        params.onJump?.(target);
        n.close();
      };
    } catch {
      // Fall through to Rust native notification.
    }
  }

  void tauriApi
    .sendDesktopNotification(params.title, params.body, subtitle, params.sound ?? true, target)
    .catch(() => {});
}
