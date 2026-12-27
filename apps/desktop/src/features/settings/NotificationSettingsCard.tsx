import { useState } from "react";
import { Bell, Send, Volume2, VolumeX } from "lucide-react";
import {
  getNotificationPrefs,
  saveNotificationPrefs,
  type NotificationMode,
} from "@/lib/notificationPrefs";
import { useNotificationToastStore } from "@/lib/notificationJump";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { DndSettingsCard } from "./DndSettingsCard";
import { NotificationKeywordsCard } from "./NotificationKeywordsCard";

const MODES: ReadonlyArray<{ id: NotificationMode; label: string }> = [
  { id: "all", label: "All messages" },
  { id: "mentions_and_dms", label: "DMs & mentions" },
  { id: "off", label: "Off" },
];

export function NotificationSettingsCard() {
  const [prefs, setPrefs] = useState(() => getNotificationPrefs());
  const [testStatus, setTestStatus] = useState<string | null>(null);

  const updateMode = (mode: NotificationMode) => {
    const next = { ...prefs, mode };
    setPrefs(next);
    saveNotificationPrefs(next);
  };

  const toggleSound = () => {
    const next = { ...prefs, sound: !prefs.sound };
    setPrefs(next);
    saveNotificationPrefs(next);
  };

  const handleTest = async () => {
    if (prefs.mode === "off") {
      setTestStatus("Notifications are off — enable them to test");
      window.setTimeout(() => setTestStatus(null), 3000);
      return;
    }
    setTestStatus("Sending...");
    const { activeWorkspaceId, activeChannelId, conversations } = useAppStore.getState();
    const targetChannel =
      conversations.find((c) => c.id === activeChannelId) ?? conversations[0] ?? null;
    const jumpTarget =
      activeWorkspaceId && targetChannel
        ? {
            workspaceId: activeWorkspaceId,
            channelId: targetChannel.id,
            ts: targetChannel.lastMessageTs,
            threadTs: null,
          }
        : null;
    useNotificationToastStore.getState().push({
      title: targetChannel ? `#${targetChannel.name}` : "SlackLite",
      body: "Desktop notifications are working!",
      subtitle: "Test notification",
      target: jumpTarget,
    });
    try {
      await tauriApi.sendDesktopNotification(
        "SlackLite",
        "Desktop notifications are working!",
        "Test notification",
        prefs.sound,
        jumpTarget,
      );
      setTestStatus("Sent to OS Notification Center");
    } catch (err) {
      setTestStatus(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not send OS notification",
      );
    }
    window.setTimeout(() => setTestStatus(null), 4000);
  };

  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Desktop notifications
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Receive live Slack alerts and native OS push banners every 15s
            </p>
          </div>
        </div>

        <button
          type="button"
          data-notif-test-btn="true"
          disabled={prefs.mode === "off"}
          onClick={() => void handleTest()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-40"
        >
          <Send className="h-3 w-3" />
          Test notification
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-xs">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => updateMode(m.id)}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                prefs.mode === m.id
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={toggleSound}
          disabled={prefs.mode === "off"}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-40"
        >
          {prefs.sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {prefs.sound ? "Sound on" : "Sound off"}
        </button>
      </div>

      {testStatus && (
        <p className="mt-2 text-[11px] text-[var(--sl-link)]">{testStatus}</p>
      )}

      <NotificationKeywordsCard />
      <DndSettingsCard />
    </section>
  );
}
