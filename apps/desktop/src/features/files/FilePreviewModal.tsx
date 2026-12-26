import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, FileAudio, FileText, Loader2 } from "lucide-react";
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
import { FilePreviewHeader } from "./FilePreviewHeader";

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
        <FilePreviewHeader
          file={file}
          kind={kind}
          hasBlobUrl={Boolean(blobUrl)}
          loading={loading}
          zoomed={zoomed}
          fullscreen={fullscreen}
          downloading={downloading}
          savedPath={savedPath}
          downloadError={downloadError}
          onToggleZoom={() => setZoomed((v) => !v)}
          onReload={() => setReloadNonce((n) => n + 1)}
          onToggleFullscreen={() => setFullscreen((v) => !v)}
          onDownload={() => void handleDownload()}
          onClose={onClose}
        />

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
