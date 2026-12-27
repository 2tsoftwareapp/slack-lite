import { Bell, BellOff } from "lucide-react";
import { useEffect, useState } from "react";
import {
  type ChannelNotificationOverride,
  getChannelNotificationOverride,
  setChannelNotificationOverride,
} from "@/lib/notificationPrefs";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";

interface ChannelNotificationsSectionProps {
  channel: Conversation;
}

const OPTIONS: { value: ChannelNotificationOverride; label: string; hint: string }[] = [
  { value: "default", label: "Default", hint: "Use workspace setting" },
  { value: "all", label: "All messages", hint: "Every new message" },
  { value: "mentions", label: "Mentions", hint: "Only @mentions" },
  { value: "nothing", label: "Nothing", hint: "No desktop alerts" },
];

/** Per-channel desktop notification override selector (independent of Mute). */
export function ChannelNotificationsSection({ channel }: ChannelNotificationsSectionProps) {
  const isMuted = useAppStore((s) =>
    (s.mutedByWorkspace[channel.workspaceId] ?? []).includes(channel.id),
  );
  const toggleMuteChannel = useAppStore((s) => s.toggleMuteChannel);

  const [override, setOverride] = useState<ChannelNotificationOverride>(() =>
    getChannelNotificationOverride(channel.workspaceId, channel.id),
  );

  useEffect(() => {
    setOverride(getChannelNotificationOverride(channel.workspaceId, channel.id));
  }, [channel.workspaceId, channel.id]);

  const handleSelect = (next: ChannelNotificationOverride) => {
    setOverride(next);
    setChannelNotificationOverride(channel.workspaceId, channel.id, next);
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
          {isMuted ? <BellOff className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
          <span>Notifications</span>
        </div>
        <button
          type="button"
          onClick={() => toggleMuteChannel(channel.id)}
          className="rounded px-2 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
        >
          {isMuted ? "Unmute" : "Mute"}
        </button>
      </div>

      <div
        className="grid grid-cols-2 gap-1.5"
        role="radiogroup"
        aria-label="Channel notification override"
      >
        {OPTIONS.map((opt) => {
          const active = override === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => handleSelect(opt.value)}
              className={`rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                active
                  ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10 text-[var(--sl-text-primary)]"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
              }`}
            >
              <p className="text-[11px] font-semibold">{opt.label}</p>
              <p className="text-[10px] text-[var(--sl-text-muted)]">{opt.hint}</p>
            </button>
          );
        })}
      </div>

      {isMuted && (
        <p className="text-[10px] text-[var(--sl-text-muted)]">
          This conversation is muted. Unmute to receive notifications.
        </p>
      )}
    </div>
  );
}
