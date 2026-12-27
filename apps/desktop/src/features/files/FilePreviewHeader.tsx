import {
  AlertTriangle,
  Check,
  Download,
  FolderOpen,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatFileSize } from "@/components/ui";
import { tauriApi } from "@/services/tauri";
import type { MessageFile } from "@/types";

interface FilePreviewHeaderProps {
  file: MessageFile;
  kind: string;
  galleryLabel?: string | null;
  detailsOpen?: boolean;
  hasBlobUrl: boolean;
  loading: boolean;
  zoomed: boolean;
  fullscreen: boolean;
  downloading: boolean;
  savedPath: string | null;
  downloadError: string | null;
  onToggleZoom: () => void;
  onToggleDetails?: () => void;
  onReload: () => void;
  onToggleFullscreen: () => void;
  onDownload: () => void;
  onClose: () => void;
}

/** Header toolbar and download status banner for `FilePreviewModal`. */
export function FilePreviewHeader({
  file,
  kind,
  galleryLabel,
  detailsOpen = false,
  hasBlobUrl,
  loading,
  zoomed,
  fullscreen,
  downloading,
  savedPath,
  downloadError,
  onToggleZoom,
  onToggleDetails,
  onReload,
  onToggleFullscreen,
  onDownload,
  onClose,
}: FilePreviewHeaderProps) {
  return (
    <>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              data-preview-filename="true"
              className="truncate text-sm font-bold text-[var(--sl-text-primary)]"
            >
              {file.title || file.name}
            </h2>
            {galleryLabel && (
              <span className="shrink-0 rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--sl-text-secondary)]">
                {galleryLabel}
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
            {[file.filetype?.toUpperCase(), file.mimetype, formatFileSize(file.size)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {kind === "image" && hasBlobUrl && (
            <button
              type="button"
              title={zoomed ? "Fit to screen" : "Actual size"}
              onClick={onToggleZoom}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
            >
              {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            </button>
          )}
          {onToggleDetails && (
            <button
              type="button"
              data-toggle-file-details="true"
              title={detailsOpen ? "Hide file details" : "File details & actions"}
              onClick={onToggleDetails}
              className={`rounded-md border border-[var(--sl-canvas-border)] p-1.5 transition-colors ${
                detailsOpen
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-link)]"
                  : "bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              <Info className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            title="Reload preview"
            onClick={onReload}
            disabled={loading}
            className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)] disabled:opacity-40"
          >
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            title={fullscreen ? "Exit full screen" : "Full screen"}
            onClick={onToggleFullscreen}
            className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5 text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          {file.urlPrivate && (
            <button
              type="button"
              title={savedPath ? `Show in folder (${savedPath})` : `Download ${file.name}`}
              onClick={onDownload}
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
    </>
  );
}
