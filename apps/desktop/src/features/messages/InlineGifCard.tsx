import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { useAccessibilityStore } from "@/lib/accessibilityStore";

interface InlineGifCardProps {
  url: string;
}

/** Renders an inline GIF while honoring the Accessibility "Pause animated GIFs / Reduce motion" setting. */
export function InlineGifCard({ url }: InlineGifCardProps) {
  const pausedByPref = useAccessibilityStore((s) => s.pauseAnimatedGifs || s.reduceMotion);
  const [manualPlaying, setManualPlaying] = useState(false);
  const isPaused = pausedByPref && !manualPlaying;

  return (
    <div
      data-inline-gif="true"
      data-gif-paused={String(isPaused)}
      className="relative inline-block overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]"
    >
      {isPaused ? (
        <button
          type="button"
          data-inline-gif-play="true"
          onClick={() => setManualPlaying(true)}
          aria-label="Play paused GIF"
          className="flex h-36 w-56 flex-col items-center justify-center gap-2 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]">
            <Play className="h-4 w-4 text-[var(--sl-text-primary)]" />
          </span>
          <span className="font-medium">GIF paused · Click to play</span>
        </button>
      ) : (
        <>
          <img
            src={url}
            alt="Animated GIF"
            loading="lazy"
            className="max-h-60 max-w-xs object-contain"
          />
          {pausedByPref && (
            <button
              type="button"
              onClick={() => setManualPlaying(false)}
              aria-label="Pause GIF"
              className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-black/85"
            >
              <Pause className="h-3 w-3" />
              Pause
            </button>
          )}
        </>
      )}
    </div>
  );
}
