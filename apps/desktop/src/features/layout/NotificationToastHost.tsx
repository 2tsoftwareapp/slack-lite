import { useEffect } from "react";
import { Bell, X } from "lucide-react";
import {
  jumpToNotificationTarget,
  useNotificationToastStore,
  type NotificationToastItem,
} from "@/lib/notificationJump";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { NotificationJumpTarget } from "@/types";

const AUTO_DISMISS_MS = 6_500;

function runJump(target: NotificationJumpTarget) {
  const s = useAppStore.getState();
  void jumpToNotificationTarget(target, {
    activeWorkspaceId: s.activeWorkspaceId,
    setActivePanel: s.setActivePanel,
    setRailView: s.setRailView,
    setHomeSubView: s.setHomeSubView,
    setSearchOpen: s.setSearchOpen,
    selectWorkspace: s.selectWorkspace,
    selectChannel: s.selectChannel,
    openSearchHit: s.openSearchHit,
  });
}

function NotificationToastCard({
  toast,
  onDismiss,
}: {
  toast: NotificationToastItem;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const handleClick = () => {
    onDismiss(toast.id);
    if (toast.target) runJump(toast.target);
  };

  return (
    <div
      data-notification-toast={toast.id}
      role="status"
      className="pointer-events-auto flex w-80 items-start gap-2.5 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3 shadow-2xl transition-colors hover:border-[var(--sl-link)]"
    >
      <button
        type="button"
        data-notification-toast-jump="true"
        onClick={handleClick}
        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
      >
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-[var(--sl-link)]">
          <Bell className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--sl-text-primary)]">
            <span className="truncate">{toast.title}</span>
            {toast.subtitle && (
              <span className="shrink-0 text-[11px] font-normal text-[var(--sl-text-muted)]">
                · {toast.subtitle}
              </span>
            )}
          </span>
          <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--sl-text-secondary)]">
            {toast.body}
          </span>
          {toast.target && (
            <span className="mt-1 block text-[11px] font-medium text-[var(--sl-link)]">
              Click to jump to message
            </span>
          )}
        </span>
      </button>

      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** Listens for native OS notification clicks and renders clickable in-app notification toasts. */
export function NotificationToastHost() {
  const toasts = useNotificationToastStore((s) => s.toasts);
  const dismiss = useNotificationToastStore((s) => s.dismiss);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | null = null;

    void tauriApi
      .onNotificationClick((target) => {
        if (active) runJump(target);
      })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {
        // Non-Tauri browser preview environment.
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      data-notification-toast-host="true"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2"
    >
      {toasts.map((toast) => (
        <NotificationToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </div>
  );
}
