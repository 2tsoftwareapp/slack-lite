import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppWindow } from "lucide-react";
import { isDndScheduleQuietNow, loadDndSchedule } from "@/lib/dndSchedule";
import { queryKeys } from "@/lib/queryClient";
import {
  computeTrayUnreadSummary,
  formatWindowBadgeTitle,
  loadTrayPrefs,
  saveTrayPrefs,
} from "@/lib/trayPrefs";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

function SwitchRow({
  title,
  description,
  checked,
  disabled,
  dataAttr,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  dataAttr: Record<string, string>;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-[var(--sl-text-primary)]">{title}</p>
        <p className="text-[11px] text-[var(--sl-text-muted)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        {...dataAttr}
        onClick={onToggle}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
          checked ? "bg-[var(--sl-accent)]" : "bg-[var(--sl-canvas-border)]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-4.5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

/** Settings card for System Tray, Dock / Taskbar badge, and Launch at login preferences. */
export function TraySettingsCard() {
  const qc = useQueryClient();
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const mutedByWorkspace = useAppStore((s) => s.mutedByWorkspace);
  const [prefs, setPrefs] = useState(() => loadTrayPrefs());

  const autostartQuery = useQuery({
    queryKey: queryKeys.autostartState(),
    queryFn: () => tauriApi.getAutostartState(),
    staleTime: 60_000,
    retry: false,
  });

  const autostartMutation = useMutation({
    mutationFn: (next: { enabled: boolean; startMinimized: boolean }) =>
      tauriApi.setAutostart(next.enabled, next.startMinimized),
    onSuccess: (saved) => {
      qc.setQueryData(queryKeys.autostartState(), saved);
    },
  });

  const autostart = autostartQuery.data ?? { enabled: false, startMinimized: false };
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
              System Tray, Dock Badge &amp; Startup
            </h2>
            <p className="mt-0.5 text-xs text-[var(--sl-text-muted)]">
              Keep Slack Lite in your menu bar / system tray with unread badges and optional launch
              at login.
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
        <SwitchRow
          title="Minimize to tray on window close"
          description="Closing the window keeps Slack Lite running in the background instead of quitting."
          checked={prefs.minimizeToTray}
          dataAttr={{ "data-tray-minimize-toggle": "true" }}
          onToggle={toggleMinimizeToTray}
        />
        <SwitchRow
          title="Show Dock / Taskbar unread badge"
          description="Display unread mention counts and dot on the macOS Dock, Windows Taskbar, and Linux launcher."
          checked={prefs.showDockBadge}
          dataAttr={{ "data-dock-badge-toggle": "true" }}
          onToggle={toggleDockBadge}
        />
        <SwitchRow
          title="Launch at login"
          description="Automatically start Slack Lite when you sign in to your computer."
          checked={autostart.enabled}
          disabled={autostartMutation.isPending}
          dataAttr={{ "data-autostart-toggle": "true" }}
          onToggle={() =>
            autostartMutation.mutate({
              enabled: !autostart.enabled,
              startMinimized: autostart.enabled ? false : autostart.startMinimized,
            })
          }
        />
        <SwitchRow
          title="Start minimized in background"
          description="Launch silently in the menu bar / system tray when starting at login."
          checked={autostart.enabled && autostart.startMinimized}
          disabled={!autostart.enabled || autostartMutation.isPending}
          dataAttr={{ "data-autostart-minimized-toggle": "true" }}
          onToggle={() =>
            autostartMutation.mutate({
              enabled: true,
              startMinimized: !autostart.startMinimized,
            })
          }
        />
      </div>

      {autostartMutation.error && (
        <p className="mt-2.5 text-[11px] text-[var(--sl-danger-text)]">
          {autostartMutation.error instanceof Error
            ? autostartMutation.error.message
            : "Could not update launch-at-login setting."}
        </p>
      )}
    </section>
  );
}
