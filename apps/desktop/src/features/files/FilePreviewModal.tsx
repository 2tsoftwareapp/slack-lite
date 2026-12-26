import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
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
import { FilePreviewBody } from "./FilePreviewBody";
import { FilePreviewHeader } from "./FilePreviewHeader";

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
          <FilePreviewBody
            file={file}
            kind={kind}
            loading={preview.loading}
            error={preview.error}
            bytes={preview.bytes}
            blobUrl={preview.blobUrl}
            textContent={textContent}
            zoomed={preview.zoomed}
            reloadNonce={preview.reloadNonce}
          />
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
