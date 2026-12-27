import {
  Check,
  Copy,
  ExternalLink,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/components/ui";
import { tauriApi } from "@/services/tauri";
import { formatHuddleDuration, HUDDLE_QUICK_REACTIONS, useHuddleStore } from "./huddleStore";

/** Slack-style active Huddle dock anchored at the bottom of the channel sidebar. */
export function HuddleDockBar() {
  const active = useHuddleStore((s) => s.active);
  const reactions = useHuddleStore((s) => s.reactions);
  const toggleMute = useHuddleStore((s) => s.toggleMute);
  const toggleCamera = useHuddleStore((s) => s.toggleCamera);
  const toggleScreenShare = useHuddleStore((s) => s.toggleScreenShare);
  const sendReaction = useHuddleStore((s) => s.sendReaction);
  const pruneReactions = useHuddleStore((s) => s.pruneReactions);
  const leaveHuddle = useHuddleStore((s) => s.leaveHuddle);

  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      pruneReactions(t);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, pruneReactions]);

  if (!active) return null;

  const handleCopyLink = () => {
    void navigator.clipboard?.writeText(active.huddleUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div
      data-huddle-dock="true"
      className="mx-2 mb-2 shrink-0 rounded-lg border border-[var(--sl-sidebar-border)] bg-[var(--sl-canvas-surface)] p-2.5 text-xs shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--sl-accent)] text-[var(--sl-accent-fg)]">
            <Headphones className="h-3 w-3" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--sl-text-primary)]">
              {active.channelName}
            </p>
            <p className="font-mono text-[10px] text-[var(--sl-presence-online)]">
              Huddle · {formatHuddleDuration(active.startedAt, now)}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-huddle-leave-btn="true"
          title="Leave Huddle"
          onClick={leaveHuddle}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--sl-danger-text)] hover:opacity-90"
        >
          <PhoneOff className="h-3 w-3" />
          Leave
        </button>
      </div>

      {/* Live reaction burst preview */}
      {reactions.length > 0 && (
        <div
          data-huddle-reactions-feed="true"
          className="mt-2 flex flex-wrap items-center gap-1 rounded bg-[var(--sl-canvas-bg)] px-2 py-1 text-sm"
        >
          {reactions.map((r) => (
            <span key={r.id}>{r.emoji}</span>
          ))}
        </div>
      )}

      {/* Primary audio / video / screen-share controls */}
      <div className="mt-2 flex items-center gap-1">
        <button
          type="button"
          data-huddle-mute-btn="true"
          aria-pressed={active.muted}
          title={active.muted ? "Unmute mic" : "Mute mic"}
          onClick={toggleMute}
          className={cn(
            "flex flex-1 items-center justify-center gap-1 rounded-md border py-1 text-[11px] font-medium transition-colors",
            active.muted
              ? "border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] text-[var(--sl-danger-text)]"
              : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]",
          )}
        >
          {active.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          {active.muted ? "Muted" : "Mic"}
        </button>
        <button
          type="button"
          data-huddle-cam-btn="true"
          aria-pressed={active.cameraOn}
          title={active.cameraOn ? "Turn off camera" : "Turn on camera"}
          onClick={toggleCamera}
          className={cn(
            "flex items-center justify-center rounded-md border px-2 py-1 transition-colors",
            active.cameraOn
              ? "border-[var(--sl-link)] bg-[var(--sl-canvas-bg)] text-[var(--sl-link)]"
              : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]",
          )}
        >
          {active.cameraOn ? (
            <Video className="h-3.5 w-3.5" />
          ) : (
            <VideoOff className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          data-huddle-screen-btn="true"
          aria-pressed={active.screenSharing}
          title={active.screenSharing ? "Stop screen share" : "Share screen"}
          onClick={toggleScreenShare}
          className={cn(
            "flex items-center justify-center rounded-md border px-2 py-1 transition-colors",
            active.screenSharing
              ? "border-[var(--sl-accent)] bg-[var(--sl-accent)] text-[var(--sl-accent-fg)]"
              : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]",
          )}
        >
          <MonitorUp className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live reactions + Slack desktop/web handoff */}
      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--sl-canvas-border)] pt-2">
        <div className="flex items-center gap-0.5">
          {HUDDLE_QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              data-huddle-react={emoji}
              onClick={() => sendReaction(emoji)}
              title={`React ${emoji}`}
              className="rounded px-1 py-0.5 text-xs hover:bg-[var(--sl-canvas-hover)]"
            >
              {emoji}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Copy Huddle link"
            onClick={handleCopyLink}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            {copied ? (
              <Check className="h-3 w-3 text-[var(--sl-presence-online)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            data-huddle-handoff-btn="true"
            title="Open live Slack Huddle room in browser"
            onClick={() => void tauriApi.openSlackInBrowser(active.huddleUrl)}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-canvas-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <ExternalLink className="h-2.5 w-2.5" />
            Slack
          </button>
        </div>
      </div>
    </div>
  );
}
