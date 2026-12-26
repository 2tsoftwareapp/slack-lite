import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  Download,
  FileAudio,
  FileText,
  FolderOpen,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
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

const DocxPreview = lazy(() => import("./DocxPreview").then((m) => ({ default: m.DocxPreview })));
const HtmlPreview = lazy(() => import("./HtmlPreview").then((m) => ({ default: m.HtmlPreview })));
const MarkdownPreview = lazy(() =>
  import("./MarkdownPreview").then((m) => ({ default: m.MarkdownPreview })),
);
const PptxPreview = lazy(() => import("./PptxPreview").then((m) => ({ default: m.PptxPreview })));
const SpreadsheetPreview = lazy(() =>
  import("./SpreadsheetPreview").then((m) => ({ default: m.SpreadsheetPreview })),
);
const TextPreview = lazy(() => import("./TextPreview").then((m) => ({ default: m.TextPreview })));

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
  const [fullscreen, setFullscreen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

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
  }, [file, kind, reloadNonce, workspaceId]);

  const textContent = useMemo(() => {
    if (!bytes) return file.textPreview ?? "";
    if (kind === "markdown" || kind === "html" || kind === "text") return decodeBytesToText(bytes);
    return "";
  }, [bytes, file.textPreview, kind]);

  const handleDownload = async () => {
    if (!file.urlPrivate || downloading) return;
    if (savedPath) {
      void tauriApi.revealInFileManager(savedPath);
      return;
    }
    setDownloading(true);
    setDownloadError(null);
    try {
      const saved = await tauriApi.downloadFile(workspaceId, file.urlPrivate, file.name);
      setSavedPath(saved.path);
      void tauriApi.revealInFileManager(saved.path);
    } catch (err) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Download failed";
      setDownloadError(msg);
    } finally {
      setDownloading(false);
    }
  };

  const modal = (
    <div
      className={`fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-[2px] ${
        fullscreen ? "p-0" : "p-3"
      }`}
      onMouseDown={(e) => {
        if (!fullscreen && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex flex-col overflow-hidden border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl ${
          fullscreen
            ? "h-screen w-screen rounded-none border-0"
            : "h-[92vh] w-[94vw] max-w-7xl rounded-xl border"
        }`}
      >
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
            <button
              type="button"
              title="Reload preview"
              onClick={() => setReloadNonce((n) => n + 1)}
              disabled={loading}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)] disabled:opacity-40"
            >
              <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              title={fullscreen ? "Exit full screen" : "Full screen"}
              onClick={() => setFullscreen((v) => !v)}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
            >
              {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            {file.urlPrivate && (
              <button
                type="button"
                title={savedPath ? `Show in folder (${savedPath})` : `Download ${file.name}`}
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : savedPath ? (
                  <FolderOpen className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {savedPath ? "Show in folder" : "Download"}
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

        {(savedPath || downloadError) && (
          <div
            className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sl-canvas-border)] px-4 py-1.5 text-xs"
            style={{
              backgroundColor: downloadError ? "var(--sl-danger-bg)" : "var(--sl-canvas-surface)",
              color: downloadError ? "var(--sl-danger-text)" : "var(--sl-text-secondary)",
            }}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              {downloadError ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{downloadError}</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--sl-presence-online)]" />
                  <span className="truncate">Saved to {savedPath}</span>
                </>
              )}
            </span>
            {savedPath && (
              <button
                type="button"
                onClick={() => void tauriApi.revealInFileManager(savedPath)}
                className="shrink-0 font-semibold text-[var(--sl-link)] hover:underline"
              >
                Reveal
              </button>
            )}
          </div>
        )}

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
              key={reloadNonce}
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
          ) : kind === "word" && bytes ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <DocxPreview bytes={bytes} fileName={file.name} />
            </Suspense>
          ) : kind === "pptx" && bytes ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <PptxPreview bytes={bytes} fileName={file.name} />
            </Suspense>
          ) : kind === "spreadsheet" && bytes ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <SpreadsheetPreview bytes={bytes} fileName={file.name} />
            </Suspense>
          ) : kind === "markdown" ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <MarkdownPreview text={textContent} />
            </Suspense>
          ) : kind === "html" ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <HtmlPreview text={textContent} fileName={file.name} reloadKey={reloadNonce} />
            </Suspense>
          ) : kind === "text" ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <TextPreview text={textContent} fileName={file.name} />
            </Suspense>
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

function PreviewChunkFallback() {
  return (
    <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--sl-link)]" />
      Loading viewer...
    </div>
  );
}
