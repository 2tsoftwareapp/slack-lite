import { Activity, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import type { MessageFile } from "@/types";
import { FileDetailsSidebar } from "./FileDetailsSidebar";
import { GalleryEdgeArrows, GalleryFilmstrip } from "./FileGalleryControls";
import { FilePreviewBody } from "./FilePreviewBody";
import { FilePreviewHeader } from "./FilePreviewHeader";
import { resolveGalleryItems, stepGalleryIndex } from "./fileGallery";
import {
  classifyFileKind,
  decodeBase64ToBytes,
  decodeBytesToText,
  resolvePreviewMime,
} from "./fileKind";

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

interface FilePreviewModalProps {
  workspaceId: string;
  file: MessageFile;
  /** Optional ordered sibling files for multi-file gallery carousel navigation. */
  files?: MessageFile[];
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
  loading: true,
  error: null,
  bytes: null,
  blobUrl: null,
  zoomed: false,
  fullscreen: false,
  reloadNonce: 0,
};

export function FilePreviewModal({ workspaceId, file, files, onClose }: FilePreviewModalProps) {
  const gallery = useMemo(() => resolveGalleryItems(file, files), [file, files]);
  const [modalUi, setModalUi] = useState<{
    activeIndex: number;
    detailsOpen: boolean;
    titleOverrides: Record<string, string>;
  }>({ activeIndex: gallery.initialIndex, detailsOpen: false, titleOverrides: {} });

  useEffect(() => {
    setModalUi((prev) => ({ ...prev, activeIndex: gallery.initialIndex }));
  }, [gallery.initialIndex, file.id]);

  const activeFile = gallery.items[modalUi.activeIndex] ?? file;
  const kind = useMemo(() => classifyFileKind(activeFile), [activeFile]);
  const [preview, setPreview] = useState<PreviewState>(INITIAL_PREVIEW);
  const displayFile = modalUi.titleOverrides[activeFile.id]
    ? { ...activeFile, title: modalUi.titleOverrides[activeFile.id] }
    : activeFile;
  const [download, setDownload] = useState<{
    downloading: boolean;
    savedPath: string | null;
    error: string | null;
  }>({ downloading: false, savedPath: null, error: null });

  const goPrev = () =>
    setModalUi((p) => ({
      ...p,
      activeIndex: stepGalleryIndex(p.activeIndex, -1, gallery.items.length),
    }));
  const goNext = () =>
    setModalUi((p) => ({
      ...p,
      activeIndex: stepGalleryIndex(p.activeIndex, 1, gallery.items.length),
    }));

  useKeyBindings([
    { key: KEYS.ESCAPE, allowInInput: true, handler: onClose },
    ...(gallery.items.length > 1
      ? [
          { key: KEYS.ARROW_LEFT, allowInInput: false, handler: goPrev },
          { key: KEYS.ARROW_RIGHT, allowInInput: false, handler: goNext },
        ]
      : []),
  ]);

  useEffect(() => {
    setDownload({ downloading: false, savedPath: null, error: null });
    setPreview((p) => ({ ...p, zoomed: false, bytes: null, blobUrl: null, error: null }));
  }, [activeFile.id]);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    const load = async () => {
      if (kind === "other") {
        setPreview((p) => ({ ...p, loading: false }));
        return;
      }
      if (!activeFile.urlPrivate) {
        setPreview((p) => ({
          ...p,
          loading: false,
          bytes: activeFile.textPreview ? new TextEncoder().encode(activeFile.textPreview) : null,
          error: activeFile.textPreview ? null : "No preview URL available for this file.",
        }));
        return;
      }

      setPreview((p) => ({ ...p, loading: true, error: null }));
      try {
        const res = await tauriApi.fetchFilePreview(workspaceId, activeFile.urlPrivate);
        if (cancelled) return;
        const decoded = decodeBase64ToBytes(res.bytesBase64);
        if (kind === "image" || kind === "pdf" || kind === "audio" || kind === "video") {
          const mime = resolvePreviewMime(activeFile, res.contentType);
          objectUrl = URL.createObjectURL(
            new Blob([decoded.buffer as ArrayBuffer], { type: mime }),
          );
        }
        setPreview((p) => ({ ...p, loading: false, bytes: decoded, blobUrl: objectUrl }));
      } catch (err) {
        if (!cancelled) {
          setPreview((p) => ({
            ...p,
            loading: false,
            error: errMsg(err, "Failed to load file preview"),
          }));
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeFile, kind, preview.reloadNonce, workspaceId]);

  const textContent = useMemo(() => {
    if (!preview.bytes) return activeFile.textPreview ?? "";
    if (kind === "markdown" || kind === "html" || kind === "text") {
      return decodeBytesToText(preview.bytes);
    }
    return "";
  }, [preview.bytes, activeFile.textPreview, kind]);

  const handleDownload = async () => {
    if (!activeFile.urlPrivate || download.downloading) return;
    if (download.savedPath) {
      void tauriApi.revealInFileManager(download.savedPath);
      return;
    }
    setDownload((d) => ({ ...d, downloading: true, error: null }));
    try {
      const saved = await tauriApi.downloadFile(
        workspaceId,
        activeFile.urlPrivate,
        activeFile.name,
      );
      setDownload({ downloading: false, savedPath: saved.path, error: null });
      void tauriApi.revealInFileManager(saved.path);
    } catch (err) {
      setDownload((d) => ({ ...d, downloading: false, error: errMsg(err, "Download failed") }));
    }
  };

  const modal = (
    <div
      data-file-preview-modal="true"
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
          file={displayFile}
          kind={kind}
          galleryLabel={
            gallery.items.length > 1
              ? `${modalUi.activeIndex + 1} of ${gallery.items.length}`
              : null
          }
          detailsOpen={modalUi.detailsOpen}
          hasBlobUrl={Boolean(preview.blobUrl)}
          loading={preview.loading}
          zoomed={preview.zoomed}
          fullscreen={preview.fullscreen}
          downloading={download.downloading}
          savedPath={download.savedPath}
          downloadError={download.error}
          onToggleZoom={() => setPreview((p) => ({ ...p, zoomed: !p.zoomed }))}
          onToggleDetails={() => setModalUi((p) => ({ ...p, detailsOpen: !p.detailsOpen }))}
          onReload={() => setPreview((p) => ({ ...p, reloadNonce: p.reloadNonce + 1 }))}
          onToggleFullscreen={() => setPreview((p) => ({ ...p, fullscreen: !p.fullscreen }))}
          onDownload={() => void handleDownload()}
          onClose={onClose}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="relative flex-1 overflow-hidden bg-[var(--sl-canvas-bg)]">
            <GalleryEdgeArrows total={gallery.items.length} onPrev={goPrev} onNext={goNext} />
            <FilePreviewBody
              file={displayFile}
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
          <Activity mode={modalUi.detailsOpen ? "visible" : "hidden"}>
            <FileDetailsSidebar
              workspaceId={workspaceId}
              file={displayFile}
              onRenamed={(next) =>
                setModalUi((p) => ({
                  ...p,
                  titleOverrides: { ...p.titleOverrides, [activeFile.id]: next },
                }))
              }
              onDeleted={onClose}
            />
          </Activity>
        </div>

        <GalleryFilmstrip
          workspaceId={workspaceId}
          items={gallery.items}
          activeIndex={modalUi.activeIndex}
          onSelect={(idx) => setModalUi((p) => ({ ...p, activeIndex: idx }))}
        />
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
