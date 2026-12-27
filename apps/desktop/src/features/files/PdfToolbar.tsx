import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  RotateCcw,
  RotateCw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { clampPdfPage, PDF_MAX_ZOOM, PDF_MIN_ZOOM } from "./pdfViewerUtils";

interface PdfToolbarProps {
  page: number;
  numPages: number;
  zoom: number;
  rotation: number;
  searchQuery: string;
  matchCount: number;
  activeMatchIndex: number;
  onGoToPage: (page: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onSearchChange: (q: string) => void;
  onPrevMatch: () => void;
  onNextMatch: () => void;
}

/** Interactive toolbar for PDF page jump, zoom, rotation, and in-PDF text search. */
export function PdfToolbar({
  page,
  numPages,
  zoom,
  rotation,
  searchQuery,
  matchCount,
  activeMatchIndex,
  onGoToPage,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onRotateLeft,
  onRotateRight,
  onSearchChange,
  onPrevMatch,
  onNextMatch,
}: PdfToolbarProps) {
  const [pageDraft, setPageDraft] = useState(String(page));
  const pageInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPageDraft(String(page));
  }, [page]);

  const commitPageDraft = () => {
    const parsed = Number.parseInt(pageDraft, 10);
    if (Number.isFinite(parsed)) {
      onGoToPage(clampPdfPage(parsed, numPages));
    } else {
      setPageDraft(String(page));
    }
  };

  useKeyListener(
    {
      key: KEYS.ENTER,
      allowInInput: true,
      handler: () => {
        commitPageDraft();
        pageInputRef.current?.blur();
      },
    },
    { targetRef: pageInputRef },
  );

  useKeyListener(
    {
      key: KEYS.ENTER,
      allowInInput: true,
      handler: () => {
        if (matchCount > 0) onNextMatch();
      },
    },
    { targetRef: searchInputRef },
  );

  return (
    <div
      data-pdf-toolbar="true"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs text-[var(--sl-text-primary)]"
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          data-pdf-prev-page="true"
          title="Previous page"
          disabled={page <= 1}
          onClick={() => onGoToPage(page - 1)}
          className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <input
          ref={pageInputRef}
          data-pdf-page-input="true"
          value={pageDraft}
          onChange={(e) => setPageDraft(e.target.value.replace(/[^0-9]/g, ""))}
          onBlur={commitPageDraft}
          aria-label="Page number"
          className="w-10 rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-1.5 py-0.5 text-center font-mono text-[11px] focus:border-[var(--sl-link)] focus:outline-none"
        />
        <span
          data-pdf-page-total="true"
          className="px-0.5 font-mono text-[11px] text-[var(--sl-text-muted)]"
        >
          / {numPages}
        </span>
        <button
          type="button"
          data-pdf-next-page="true"
          title="Next page"
          disabled={page >= numPages}
          onClick={() => onGoToPage(page + 1)}
          className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />

        <button
          type="button"
          data-pdf-zoom-out="true"
          title="Zoom out"
          disabled={zoom <= PDF_MIN_ZOOM}
          onClick={onZoomOut}
          className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-pdf-zoom-label="true"
          title="Reset zoom to 100%"
          onClick={onResetZoom}
          className="min-w-[44px] rounded px-1.5 py-0.5 text-center font-mono text-[11px] hover:bg-[var(--sl-canvas-hover)]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          data-pdf-zoom-in="true"
          title="Zoom in"
          disabled={zoom >= PDF_MAX_ZOOM}
          onClick={onZoomIn}
          className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />

        <button
          type="button"
          data-pdf-rotate-left="true"
          title="Rotate counter-clockwise"
          onClick={onRotateLeft}
          className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-pdf-rotate-right="true"
          title={`Rotate clockwise (${rotation}°)`}
          onClick={onRotateRight}
          className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--sl-text-muted)]" />
          <input
            ref={searchInputRef}
            data-pdf-search-input="true"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Find in PDF..."
            className="w-44 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1 pl-7 pr-6 text-[11px] text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        {searchQuery.trim() && (
          <>
            <span
              data-pdf-search-count="true"
              className="px-1 font-mono text-[11px] text-[var(--sl-text-muted)]"
            >
              {matchCount > 0 ? `${activeMatchIndex + 1}/${matchCount}` : "0"}
            </span>
            <button
              type="button"
              data-pdf-match-prev="true"
              disabled={matchCount === 0}
              onClick={onPrevMatch}
              title="Previous match"
              className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-35"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-pdf-match-next="true"
              disabled={matchCount === 0}
              onClick={onNextMatch}
              title="Next match"
              className="rounded p-1 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-35"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
