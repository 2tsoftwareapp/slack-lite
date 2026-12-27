import { Mic, Monitor, Square, Video, X } from "lucide-react";
import { useState } from "react";
import {
  type ClipKind,
  formatClipDuration,
  formatClipTranscriptCaption,
} from "@/features/files/mediaClipUtils";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { type CaptureSource, useClipRecorder } from "./useClipRecorder";

interface ClipRecorderModalProps {
  initialKind: ClipKind;
  onAttachClip: (file: File, caption: string) => void;
  onClose: () => void;
}

const CAPTURE_SOURCES = [
  { id: "mic", label: "Voice", icon: Mic },
  { id: "camera", label: "Camera", icon: Video },
  { id: "screen", label: "Screen", icon: Monitor },
] as const;

/** Slack-style Voice & Video Clip recorder with camera/screen capture and live transcript. */
export function ClipRecorderModal({ initialKind, onAttachClip, onClose }: ClipRecorderModalProps) {
  const [source, setSource] = useState<CaptureSource>(initialKind === "audio" ? "mic" : "camera");
  const { state, liveVideoRef, start, stop, stopStreams, setTranscript } = useClipRecorder(source);

  const handleClose = () => {
    stopStreams();
    onClose();
  };

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: handleClose });

  return (
    <div
      data-clip-recorder-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">
            {source === "mic" ? "Record voice clip" : "Record video clip"}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {state.status === "idle" && (
            <div className="grid grid-cols-3 gap-1.5">
              {CAPTURE_SOURCES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-clip-source={id}
                  onClick={() => setSource(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                    source === id
                      ? "border-[var(--sl-link)] bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                      : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-4">
            {state.status === "review" && state.blobUrl ? (
              source === "mic" ? (
                <audio controls src={state.blobUrl} className="w-full" />
              ) : (
                <video controls src={state.blobUrl} className="max-h-48 w-full rounded" />
              )
            ) : source !== "mic" && state.status === "recording" ? (
              <video
                ref={liveVideoRef}
                muted
                playsInline
                className="max-h-48 w-full rounded bg-black"
              />
            ) : (
              <>
                <span className="font-mono text-lg font-bold text-[var(--sl-text-primary)]">
                  {formatClipDuration(state.elapsedSecs)}
                </span>
                <span className="text-[11px] text-[var(--sl-text-muted)]">
                  {state.status === "recording" ? "Recording in progress..." : "Ready to record"}
                </span>
              </>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--sl-text-muted)]">
              Transcript / caption (optional)
            </label>
            <textarea
              data-clip-transcript-input="true"
              rows={2}
              value={state.transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Auto-filled via speech recognition when supported, or type a summary..."
              className="w-full resize-none rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          </div>

          {state.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{state.error}</p>}

          <div className="flex justify-end gap-2">
            {state.status === "idle" && (
              <button
                type="button"
                data-clip-start-btn="true"
                onClick={() => void start()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-danger-text)] px-4 py-1.5 font-semibold text-white hover:opacity-90"
              >
                <Mic className="h-3.5 w-3.5" />
                Start recording
              </button>
            )}
            {state.status === "recording" && (
              <button
                type="button"
                data-clip-stop-btn="true"
                onClick={stop}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-danger-text)] px-4 py-1.5 font-semibold text-white hover:opacity-90"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop ({formatClipDuration(state.elapsedSecs)})
              </button>
            )}
            {state.status === "review" && state.clipFile && (
              <button
                type="button"
                data-clip-attach-btn="true"
                onClick={() => {
                  onAttachClip(state.clipFile!, formatClipTranscriptCaption(state.transcript));
                  onClose();
                }}
                className="rounded-md bg-[var(--sl-accent)] px-4 py-1.5 font-semibold text-white hover:opacity-90"
              >
                Attach clip
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
