import { useState } from "react";
import { AppWindow } from "lucide-react";
import { isDndScheduleQuietNow, loadDndSchedule } from "@/lib/dndSchedule";
import {
  computeTrayUnreadSummary,
  formatWindowBadgeTitle,
  loadTrayPrefs,
  saveTrayPrefs,
} from "@/lib/trayPrefs";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

function SwitchToggle({
  checked,
  dataAttr,
  onToggle,
}: {
  checked: boolean;
  dataAttr: Record<string, string>;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      {...dataAttr}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-[var(--sl-accent)]" : "bg-[var(--sl-canvas-border)]"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-4.5" : "translate-x-1"
        }`}
      />
    </button>
  );
}

/** Settings card for System Tray / Menu Bar & Dock / Taskbar unread badge preferences. */
export function TraySettingsCard() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const mutedByWorkspace = useAppStore((s) => s.mutedByWorkspace);
  const [prefs, setPrefs] = useState(() => loadTrayPrefs());

  const muted = new Set(activeWorkspaceId ? (mutedByWorkspace[activeWorkspaceId] ?? []) : []);
  const { unreadCount, hasUnreads } = computeTrayUnreadSummary(conversations, muted);

  const toggleMinimizeToTray = () => {
    const next = { ...prefs, minimizeToTray: !prefs.minimizeToTray };
    setPrefs(next);
    saveTrayPrefs(next);
    void tauriApi.setMinimizeToTray(next.minimizeToTray).catch(() => {});
  };

  const toggleDockBadge = () => {
    const next = { ...prefs, showDockBadge: !prefs.showDockBadge };
    setPrefs(next);
    saveTrayPrefs(next);
    if (typeof document !== "undefined") {
      document.title = formatWindowBadgeTitle(unreadCount, hasUnreads, next.showDockBadge);
    }
    const dndActive = isDndScheduleQuietNow(loadDndSchedule());
    void tauriApi
      .updateTrayState(unreadCount, hasUnreads, dndActive, next.showDockBadge)
      .catch(() => {});
  };

  return (
    <section
      data-tray-settings-card="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <AppWindow className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              System Tray, Menu Bar &amp; Dock Badge
            </h2>
            <p className="mt-0.5 text-xs text-[var(--sl-text-muted)]">
              Keep Slack Lite in your menu bar / system tray with live unread count, Dock / Taskbar
              badge, quick status, and 1-click DND controls.
            </p>
          </div>
        </div>

        <span
          data-tray-badge-preview="true"
          className="shrink-0 rounded-md border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-1 font-mono text-[11px] text-[var(--sl-text-secondary)]"
        >
          {unreadCount > 0 ? `${unreadCount} unread` : hasUnreads ? "Unread •" : "All caught up"}
        </span>
      </div>

      <div className="mt-3.5 space-y-3 border-t border-[var(--sl-canvas-border)] pt-3.5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--sl-text-primary)]">
              Minimize to tray on window close
            </p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Closing the window keeps Slack Lite running in the background instead of quitting.
            </p>
          </div>
          <SwitchToggle
            checked={prefs.minimizeToTray}
            dataAttr={{ "data-tray-minimize-toggle": "true" }}
            onToggle={toggleMinimizeToTray}
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--sl-text-primary)]">
              Show Dock / Taskbar unread badge
            </p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">
              Display unread mention counts and dot on the macOS Dock, Windows Taskbar, and Linux
              launcher.
            </p>
          </div>
          <SwitchToggle
            checked={prefs.showDockBadge}
            dataAttr={{ "data-dock-badge-toggle": "true" }}
            onToggle={toggleDockBadge}
          />
        </div>
      </div>
    </section>
  );
}
