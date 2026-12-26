import { useRef } from "react";
import { CheckCircle2, FileImage, Loader2, Paperclip, UploadCloud, X } from "lucide-react";
import { formatFileSize } from "@/components/ui";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import type { PendingAttachment } from "./useComposerSubmit";

interface ComposerAttachmentTrayProps {
  attachments: PendingAttachment[];
  uploading: boolean;
  onRemove: (id: string) => void;
  onCaptionChange: (id: string, caption: string) => void;
  onCancelUpload: () => void;
  onSubmit?: () => void;
}

/** Multi-file attachment preview tray with per-file captions, progress bars, and Cancel upload. */
export function ComposerAttachmentTray({
  attachments,
  uploading,
  onRemove,
  onCaptionChange,
  onCancelUpload,
  onSubmit,
}: ComposerAttachmentTrayProps) {
  const trayRef = useRef<HTMLDivElement>(null);
  useKeyListener(
    { key: KEYS.ENTER, allowInInput: true, stopPropagation: true, handler: () => onSubmit?.() },
    { targetRef: trayRef, enabled: attachments.length > 0 && !uploading },
  );

  if (attachments.length === 0) return null;

  const doneCount = attachments.filter((a) => a.status === "done").length;

  return (
    <div ref={trayRef} data-attachment-tray="true" className="mx-3 mb-2 space-y-1.5">
      {uploading && (
        <div className="flex items-center justify-between rounded-md bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-[11px] text-[var(--sl-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Loader2 className="h-3 w-3 animate-spin text-[var(--sl-link)]" />
            Uploading {Math.min(doneCount + 1, attachments.length)} of {attachments.length} files...
          </span>
          <button
            type="button"
            onClick={onCancelUpload}
            className="rounded px-1.5 py-0.5 font-semibold text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
          >
            Cancel upload
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {attachments.map((item) => {
          const isImage = item.file.type.startsWith("image/");
          return (
            <div
              key={item.id}
              data-attachment-card={item.file.name}
              className="flex w-56 flex-col gap-1 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2 text-xs"
            >
              <div className="flex items-center gap-1.5">
                {item.status === "done" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--sl-presence-online)]" />
                ) : isImage ? (
                  <FileImage className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-[var(--sl-text-primary)]">
                    {item.file.name}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                    {formatFileSize(item.file.size)}
                  </p>
                </div>
                {!uploading && (
                  <button
                    type="button"
                    title={`Remove ${item.file.name}`}
                    onClick={() => onRemove(item.id)}
                    className="rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {item.status === "uploading" && (
                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--sl-canvas-border)]">
                  <div
                    className="h-full bg-[var(--sl-link)] transition-all duration-200"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}

              {item.error && (
                <p className="truncate text-[10px] text-[var(--sl-danger-text)]">{item.error}</p>
              )}

              {!uploading && item.status !== "done" && (
                <input
                  type="text"
                  value={item.caption}
                  onChange={(e) => onCaptionChange(item.id, e.target.value)}
                  placeholder="Add caption..."
                  className="w-full rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-0.5 text-[11px] text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Full-pane translucent overlay displayed while dragging files over the chat window. */
export function FileDropOverlay({ targetLabel }: { targetLabel: string }) {
  return (
    <div
      data-file-drop-overlay="true"
      className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--sl-link)] bg-[var(--sl-canvas-bg)]/90 backdrop-blur-[2px]"
    >
      <UploadCloud className="h-9 w-9 text-[var(--sl-link)]" />
      <p className="text-sm font-bold text-[var(--sl-text-primary)]">
        Upload to {targetLabel}
      </p>
      <p className="text-xs text-[var(--sl-text-muted)]">
        Drop files anywhere to attach them to your message
      </p>
    </div>
  );
}
