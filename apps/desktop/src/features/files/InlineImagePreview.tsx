import { Download, Eye, Image as ImageIcon, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { formatFileSize } from "@/components/ui";
import type { MessageFile } from "@/types";
import { getCachedImageBlobUrl, loadAuthenticatedImageUrl } from "./imagePreviewCache";

interface InlineImagePreviewProps {
  workspaceId: string;
  file: MessageFile;
  onPreview: () => void;
  onDownload?: () => void;
}

export function InlineImagePreview({
  workspaceId,
  file,
  onPreview,
  onDownload,
}: InlineImagePreviewProps) {
  const targetUrl = file.thumbUrl || file.urlPrivate;
  const cacheKey = targetUrl ? `${workspaceId}:${targetUrl}` : null;
  const [src, setSrc] = useState<string | null>(() =>
    cacheKey ? getCachedImageBlobUrl(cacheKey) : null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!targetUrl || src) return;
    let cancelled = false;
    setFailed(false);
    void loadAuthenticatedImageUrl(workspaceId, file, false)
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [file, src, targetUrl, workspaceId]);

  return (
    <div className="group/img inline-flex max-w-md flex-col overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
      <div className="flex items-center justify-between gap-2 px-2.5 py-1 text-[11px] text-[var(--sl-text-muted)]">
        <span className="truncate font-medium text-[var(--sl-text-secondary)]">
          {file.title || file.name}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {file.size ? <span>{formatFileSize(file.size)}</span> : null}
          <button
            type="button"
            title="Open full preview"
            onClick={onPreview}
            className="rounded p-1 hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-link)]"
          >
            <Eye className="h-3 w-3" />
          </button>
          {onDownload && file.urlPrivate && (
            <button
              type="button"
              title={`Download ${file.name}`}
              onClick={onDownload}
              className="rounded p-1 hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              <Download className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onPreview}
        title={`Preview ${file.name}`}
        className="relative flex min-h-[120px] min-w-[200px] items-center justify-center bg-[var(--sl-canvas-bg)]/60 text-left"
      >
        {src ? (
          <img
            src={src}
            alt={file.title || file.name}
            loading="lazy"
            className="max-h-72 max-w-md object-contain"
          />
        ) : failed ? (
          <div className="flex items-center gap-2 px-4 py-6 text-xs text-[var(--sl-text-muted)]">
            <ImageIcon className="h-4 w-4" />
            <span>Click to preview image</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-6 py-8 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--sl-link)]" />
            <span>Loading image...</span>
          </div>
        )}
      </button>
    </div>
  );
}
