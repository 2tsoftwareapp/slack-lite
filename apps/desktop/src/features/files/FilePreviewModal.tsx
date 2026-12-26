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
const MarkdownPreview = lazy(() => import("./MarkdownPreview").then((m) => ({ default: m.MarkdownPreview })));
const PptxPreview = lazy(() => import("./PptxPreview").then((m) => ({ default: m.PptxPreview })));
const SpreadsheetPreview = lazy(() => import("./SpreadsheetPreview").then((m) => ({ default: m.SpreadsheetPreview })));
const TextPreview = lazy(() => import("./TextPreview").then((m) => ({ default: m.TextPreview })));

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

interface FilePreviewModalProps {
  workspaceId: string;
  file: MessageFile;
  onClose: () => void;
}

interface PreviewState {
  loading: boolean;
  error: string | null;
  bytes: Uint8Array | null;
  blobUrl: string | null;
  zoomed: boolean;
  fullscreen: boolean;
  reloadNonce: number;
}

const INITIAL_PREVIEW: PreviewState = {
  loading: true, error: null, bytes: null, blobUrl: null,
  zoomed: false, fullscreen: false, reloadNonce: 0,
};

export function FilePreviewModal({ workspaceId, file, onClose }: FilePreviewModalProps) {
  const kind = useMemo(() => classifyFileKind(file), [file]);
  const [preview, setPreview] = useState<PreviewState>(INITIAL_PREVIEW);
  const [download, setDownload] = useState<{
    downloading: boolean;
    savedPath: string | null;
    error: string | null;
  }>({ downloading: false, savedPath: null, error: null });

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    const load = async () => {
      if (kind === "other") {
        setPreview((p) => ({ ...p, loading: false }));
        return;
      }
      if (!file.urlPrivate) {
        setPreview((p) => ({
          ...p,
          loading: false,
          bytes: file.textPreview ? new TextEncoder().encode(file.textPreview) : null,
          error: file.textPreview ? null : "No preview URL available for this file.",
        }));
        return;
      }

      setPreview((p) => ({ ...p, loading: true, error: null }));
      try {
        const res = await tauriApi.fetchFilePreview(workspaceId, file.urlPrivate);
        if (cancelled) return;
        const decoded = decodeBase64ToBytes(res.bytesBase64);
        if (kind === "image" || kind === "pdf" || kind === "audio" || kind === "video") {
          const mime = resolvePreviewMime(file, res.contentType);
          objectUrl = URL.createObjectURL(new Blob([decoded.buffer as ArrayBuffer], { type: mime }));
        }
        setPreview((p) => ({ ...p, loading: false, bytes: decoded, blobUrl: objectUrl }));
      } catch (err) {
        if (!cancelled) {
          setPreview((p) => ({ ...p, loading: false, error: errMsg(err, "Failed to load file preview") }));
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, kind, preview.reloadNonce, workspaceId]);

  const textContent = useMemo(() => {
    if (!preview.bytes) return file.textPreview ?? "";
    if (kind === "markdown" || kind === "html" || kind === "text") {
      return decodeBytesToText(preview.bytes);
    }
    return "";
  }, [preview.bytes, file.textPreview, kind]);

  const handleDownload = async () => {
    if (!file.urlPrivate || download.downloading) return;
    if (download.savedPath) {
      void tauriApi.revealInFileManager(download.savedPath);
      return;
    }
    setDownload((d) => ({ ...d, downloading: true, error: null }));
    try {
      const saved = await tauriApi.downloadFile(workspaceId, file.urlPrivate, file.name);
      setDownload({ downloading: false, savedPath: saved.path, error: null });
      void tauriApi.revealInFileManager(saved.path);
    } catch (err) {
      setDownload((d) => ({ ...d, downloading: false, error: errMsg(err, "Download failed") }));
    }
  };

  const modal = (
    <div
      className={`fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-[2px] ${
        preview.fullscreen ? "p-0" : "p-3"
      }`}
      onMouseDown={(e) => {
        if (!preview.fullscreen && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex flex-col overflow-hidden border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl ${
          preview.fullscreen
            ? "h-screen w-screen rounded-none border-0"
            : "h-[92vh] w-[94vw] max-w-7xl rounded-xl border"
        }`}
      >
        <FilePreviewHeader
          file={file}
          kind={kind}
          hasBlobUrl={Boolean(preview.blobUrl)}
          loading={preview.loading}
          zoomed={preview.zoomed}
          fullscreen={preview.fullscreen}
          downloading={download.downloading}
          savedPath={download.savedPath}
          downloadError={download.error}
          onToggleZoom={() => setPreview((p) => ({ ...p, zoomed: !p.zoomed }))}
          onReload={() => setPreview((p) => ({ ...p, reloadNonce: p.reloadNonce + 1 }))}
          onToggleFullscreen={() => setPreview((p) => ({ ...p, fullscreen: !p.fullscreen }))}
          onDownload={() => void handleDownload()}
          onClose={onClose}
        />

        <div className="relative flex-1 overflow-hidden bg-[var(--sl-canvas-bg)]">
          {preview.loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--sl-link)]" />
              Loading preview...
            </div>
          ) : preview.error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <AlertTriangle className="h-7 w-7 text-[var(--sl-danger-text)]" />
              <p className="max-w-md text-xs text-[var(--sl-text-secondary)]">{preview.error}</p>
            </div>
          ) : kind === "image" && preview.blobUrl ? (
            <div className="flex h-full items-center justify-center overflow-auto p-4">
              <img
                src={preview.blobUrl}
                alt={file.title || file.name}
                className={preview.zoomed ? "max-w-none" : "max-h-full max-w-full rounded object-contain"}
              />
            </div>
          ) : kind === "pdf" && preview.blobUrl ? (
            <iframe
              key={preview.reloadNonce}
              src={preview.blobUrl}
              title={file.title || file.name}
              className="h-full w-full border-0"
            />
          ) : kind === "audio" && preview.blobUrl ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
              <FileAudio className="h-12 w-12 text-[var(--sl-link)]" />
              <p className="text-sm font-medium text-[var(--sl-text-primary)]">
                {file.title || file.name}
              </p>
              <audio controls autoPlay={false} src={preview.blobUrl} className="w-full max-w-md" />
            </div>
          ) : kind === "video" && preview.blobUrl ? (
            <div className="flex h-full items-center justify-center bg-black p-4">
              <video controls src={preview.blobUrl} className="max-h-full max-w-full rounded" />
            </div>
          ) : kind === "word" && preview.bytes ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <DocxPreview bytes={preview.bytes} fileName={file.name} />
            </Suspense>
          ) : kind === "pptx" && preview.bytes ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <PptxPreview bytes={preview.bytes} fileName={file.name} />
            </Suspense>
          ) : kind === "spreadsheet" && preview.bytes ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <SpreadsheetPreview bytes={preview.bytes} fileName={file.name} />
            </Suspense>
          ) : kind === "markdown" ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <MarkdownPreview text={textContent} />
            </Suspense>
          ) : kind === "html" ? (
            <Suspense fallback={<PreviewChunkFallback />}>
              <HtmlPreview text={textContent} fileName={file.name} reloadKey={preview.reloadNonce} />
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

const PreviewChunkFallback = () => (
  <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
    <Loader2 className="h-5 w-5 animate-spin text-[var(--sl-link)]" />
    Loading viewer...
  </div>
);
