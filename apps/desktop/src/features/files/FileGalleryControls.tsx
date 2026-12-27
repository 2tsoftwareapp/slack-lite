import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MessageFile } from "@/types";
import { FileKindIcon } from "./FileKindIcon";
import { classifyFileKind } from "./fileKind";
import { getCachedImageBlobUrl } from "./imagePreviewCache";

interface GalleryEdgeArrowsProps {
  total: number;
  onPrev: () => void;
  onNext: () => void;
}

/** Left/right floating carousel arrows overlaid on the preview stage when multiple files exist. */
export function GalleryEdgeArrows({ total, onPrev, onNext }: GalleryEdgeArrowsProps) {
  if (total <= 1) return null;

  return (
    <>
      <button
        type="button"
        data-gallery-prev="true"
        aria-label="Previous file"
        title="Previous file (←)"
        onClick={onPrev}
        className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/90 text-[var(--sl-text-primary)] shadow-lg backdrop-blur-sm transition-colors hover:bg-[var(--sl-canvas-hover)]"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        data-gallery-next="true"
        aria-label="Next file"
        title="Next file (→)"
        onClick={onNext}
        className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/90 text-[var(--sl-text-primary)] shadow-lg backdrop-blur-sm transition-colors hover:bg-[var(--sl-canvas-hover)]"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </>
  );
}

interface GalleryFilmstripProps {
  workspaceId: string;
  items: MessageFile[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

/** Bottom filmstrip selector for jumping directly between files in a multi-file gallery. */
export function GalleryFilmstrip({
  workspaceId,
  items,
  activeIndex,
  onSelect,
}: GalleryFilmstripProps) {
  if (items.length <= 1) return null;

  return (
    <footer
      data-gallery-filmstrip="true"
      className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-2"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
        {items.map((item, idx) => {
          const active = idx === activeIndex;
          const kind = classifyFileKind(item);
          const thumbKey =
            kind === "image" && (item.thumbUrl || item.urlPrivate)
              ? `${workspaceId}:${item.thumbUrl || item.urlPrivate}`
              : null;
          const cachedThumb = thumbKey ? getCachedImageBlobUrl(thumbKey) : null;

          return (
            <button
              key={item.id}
              type="button"
              data-gallery-thumb={idx}
              aria-current={active ? "true" : undefined}
              title={item.title || item.name}
              onClick={() => onSelect(idx)}
              className={`flex max-w-[160px] shrink-0 items-center gap-2 rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                active
                  ? "border-[var(--sl-link)] bg-[var(--sl-canvas-hover)] font-semibold text-[var(--sl-text-primary)]"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:border-[var(--sl-link)]/60 hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {cachedThumb ? (
                <img
                  src={cachedThumb}
                  alt={item.title || item.name}
                  className="h-6 w-6 shrink-0 rounded object-cover"
                />
              ) : (
                <span className="shrink-0">
                  <FileKindIcon kind={kind} />
                </span>
              )}
              <span className="truncate">{item.title || item.name}</span>
            </button>
          );
        })}
      </div>

      <span
        data-gallery-counter="true"
        className="shrink-0 font-mono text-[11px] font-medium text-[var(--sl-text-muted)]"
      >
        {activeIndex + 1} / {items.length}
      </span>
    </footer>
  );
}
