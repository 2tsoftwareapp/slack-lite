import { useEffect, useRef, useState } from "react";
import { Captions, FileAudio, Gauge } from "lucide-react";
import {
  CLIP_PLAYBACK_SPEEDS,
  type ClipKind,
  type ClipPlaybackSpeed,
} from "./mediaClipUtils";

interface MediaClipPlayerProps {
  kind: ClipKind;
  src: string;
  title: string;
  transcript?: string | null;
}

/** Audio/video clip player with 1x/1.5x/2x playback speed selector and expandable transcript. */
export function MediaClipPlayer({ kind, src, title, transcript }: MediaClipPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [speed, setSpeed] = useState<ClipPlaybackSpeed>(1);
  const [showTranscript, setShowTranscript] = useState(Boolean(transcript?.trim()));

  useEffect(() => {
    const el = kind === "audio" ? audioRef.current : videoRef.current;
    if (el) el.playbackRate = speed;
  }, [kind, speed, src]);

  const hasTranscript = Boolean(transcript?.trim());

  return (
    <div
      data-media-clip-player="true"
      data-clip-active-speed={`${speed}x`}
      className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-6"
    >
      {kind === "audio" ? (
        <div className="flex w-full max-w-lg flex-col items-center gap-4 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--sl-link)]/15 text-[var(--sl-link)]">
            <FileAudio className="h-7 w-7" />
          </div>
          <p className="truncate text-sm font-semibold text-[var(--sl-text-primary)]">{title}</p>
          <audio ref={audioRef} controls autoPlay={false} src={src} className="w-full" />
        </div>
      ) : (
        <div className="flex max-h-[68vh] w-full max-w-4xl items-center justify-center overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-black">
          <video ref={videoRef} controls src={src} className="max-h-[68vh] max-w-full" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
        <div
          data-clip-speed-controls="true"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1"
        >
          <Gauge className="ml-1 h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          {CLIP_PLAYBACK_SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              data-clip-speed={String(s)}
              onClick={() => setSpeed(s)}
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                speed === s
                  ? "bg-[var(--sl-accent)] text-white"
                  : "text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        {hasTranscript && (
          <button
            type="button"
            data-clip-transcript-toggle="true"
            onClick={() => setShowTranscript((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <Captions className="h-3.5 w-3.5" />
            {showTranscript ? "Hide transcript" : "Show transcript"}
          </button>
        )}
      </div>

      {hasTranscript && showTranscript && (
        <div
          data-clip-transcript="true"
          className="w-full max-w-lg rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3.5 text-xs"
        >
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
            Transcript
          </p>
          <p className="whitespace-pre-wrap leading-relaxed text-[var(--sl-text-secondary)]">
            {transcript}
          </p>
        </div>
      )}
    </div>
  );
}
