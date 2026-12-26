import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Download, FileAudio, FileText, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";
import { formatFileSize } from "@/components/ui";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import type { MessageFile } from "@/types";
import {
  classifyFileKind,
  decodeBase64ToBytes,
  decodeBytesToText,
  resolvePreviewMime,
} from "./fileKind";
import { MarkdownPreview } from "./MarkdownPreview";
import { SpreadsheetPreview } from "./SpreadsheetPreview";
import { TextPreview } from "./TextPreview";

interface FilePreviewModalProps {
  workspaceId: string;
  file: MessageFile;
  onClose: () => void;
}

export function FilePreviewModal({ workspaceId, file, onClose }: FilePreviewModalProps) {
  const kind = useMemo(() => classifyFileKind(file), [file]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    const load = async () => {
      if (kind === "other") {
        setLoading(false);
        return;
      }
      if (!file.urlPrivate) {
        if (file.textPreview) {
          setBytes(new TextEncoder().encode(file.textPreview));
        } else {
          setError("No preview URL available for this file.");
        }
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await tauriApi.fetchFilePreview(workspaceId, file.urlPrivate);
        if (cancelled) return;
        const decoded = decodeBase64ToBytes(res.bytesBase64);
        setBytes(decoded);

        if (kind === "image" || kind === "pdf" || kind === "audio" || kind === "video") {
          const mime = resolvePreviewMime(file, res.contentType);
          const blob = new Blob([decoded.buffer as ArrayBuffer], { type: mime });
          objectUrl = URL.createObjectURL(blob);
          setBlobUrl(objectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load file preview";
          setError(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, kind, workspaceId]);

  const textContent = useMemo(() => {
    if (!bytes) return file.textPreview ?? "";
    if (kind === "markdown" || kind === "text") return decodeBytesToText(bytes);
    return "";
  }, [bytes, file.textPreview, kind]);

  const handleDownload = async () => {
    if (!file.urlPrivate || downloading) return;
    setDownloading(true);
    try {
      const saved = await tauriApi.downloadFile(workspaceId, file.urlPrivate, file.name);
      setSavedPath(saved.path);
    } catch {
      // Best-effort download.
    } finally {
      setDownloading(false);
    }
  };

  const modal = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-6 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-2.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
              {file.title || file.name}
            </h2>
            <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
              {[file.filetype?.toUpperCase(), file.mimetype, formatFileSize(file.size)]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {kind === "image" && blobUrl && (
              <button
                type="button"
                title={zoomed ? "Fit to screen" : "Actual size"}
                onClick={() => setZoomed((v) => !v)}
                className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
              >
                {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
              </button>
            )}
            {file.urlPrivate && (
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : savedPath ? (
                  <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {savedPath ? "Saved" : "Download"}
              </button>
            )}
            <button
              type="button"
              title="Close (Esc)"
              onClick={onClose}
              className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="relative flex-1 overflow-hidden bg-[var(--sl-canvas-bg)]">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--sl-link)]" />
              Loading preview...
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <AlertTriangle className="h-7 w-7 text-[var(--sl-danger-text)]" />
              <p className="max-w-md text-xs text-[var(--sl-text-secondary)]">{error}</p>
            </div>
          ) : kind === "image" && blobUrl ? (
            <div className="flex h-full items-center justify-center overflow-auto p-4">
              <img
                src={blobUrl}
                alt={file.title || file.name}
                className={zoomed ? "max-w-none" : "max-h-full max-w-full rounded object-contain"}
              />
            </div>
          ) : kind === "pdf" && blobUrl ? (
            <iframe
              src={blobUrl}
              title={file.title || file.name}
              className="h-full w-full border-0"
            />
          ) : kind === "audio" && blobUrl ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
              <FileAudio className="h-12 w-12 text-[var(--sl-link)]" />
              <p className="text-sm font-medium text-[var(--sl-text-primary)]">
                {file.title || file.name}
              </p>
              <audio controls autoPlay={false} src={blobUrl} className="w-full max-w-md" />
            </div>
          ) : kind === "video" && blobUrl ? (
            <div className="flex h-full items-center justify-center bg-black p-4">
              <video controls src={blobUrl} className="max-h-full max-w-full rounded" />
            </div>
          ) : kind === "spreadsheet" && bytes ? (
            <SpreadsheetPreview bytes={bytes} />
          ) : kind === "markdown" ? (
            <MarkdownPreview text={textContent} />
          ) : kind === "text" ? (
            <TextPreview text={textContent} fileName={file.name} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <FileText className="h-10 w-10 text-[var(--sl-text-muted)]" />
              <p className="text-sm font-medium text-[var(--sl-text-primary)]">
                Inline preview is not available for this file type.
              </p>
              <p className="text-xs text-[var(--sl-text-muted)]">
                Use the Download button above to open it locally.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
