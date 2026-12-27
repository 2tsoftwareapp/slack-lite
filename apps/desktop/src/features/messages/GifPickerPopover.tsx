import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAnchoredPosition } from "@/hooks/useAnchoredPosition";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { GIF_QUICK_CATEGORIES, type GifItem, searchGifs } from "@/lib/gifSearch";

interface GifPickerPopoverProps {
  anchorRef: RefObject<HTMLElement | null>;
  onSelect: (gif: GifItem) => void;
  onClose: () => void;
}

const PICKER_WIDTH = 340;
const PICKER_HEIGHT = 360;

/** Portal-rendered GIF search & trending picker anchored to the composer GIF button. */
export function GifPickerPopover({ anchorRef, onSelect, onClose }: GifPickerPopoverProps) {
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissibleLayer(true, onClose, containerRef);

  const coords = useAnchoredPosition({
    anchorRef,
    width: PICKER_WIDTH,
    height: PICKER_HEIGHT,
    align: "left",
    position: "top",
  });

  const gifsQuery = useQuery({
    queryKey: ["gifs", query.trim().toLowerCase()],
    queryFn: ({ signal }) => searchGifs(query, signal),
    staleTime: 5 * 60_000,
    retry: false,
  });

  if (!coords) return null;

  const gifs = gifsQuery.data ?? [];

  const popover = (
    <div
      ref={containerRef}
      data-gif-picker="true"
      style={{
        position: "fixed",
        top: coords.top,
        left: coords.left,
        width: PICKER_WIDTH,
        height: PICKER_HEIGHT,
      }}
      className="z-[120] flex flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl"
    >
      <div className="border-b border-[var(--sl-canvas-border)] p-2.5">
        <div className="flex items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
          <input
            type="text"
            autoFocus
            data-gif-search-input="true"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search GIFs (Tenor / Giphy)..."
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:outline-none"
          />
        </div>
        <div className="mt-2 flex items-center gap-1 overflow-x-auto pb-0.5">
          {GIF_QUICK_CATEGORIES.map((cat) => {
            const active = query.trim().toLowerCase() === cat.id;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => setQuery(cat.id)}
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-[var(--sl-link)] text-white"
                    : "bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {gifsQuery.isLoading ? (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Searching GIFs...
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {gifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                data-gif-tile={gif.id}
                title={gif.title}
                onClick={() => {
                  onSelect(gif);
                  onClose();
                }}
                className="group relative h-24 overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] hover:border-[var(--sl-link)]"
              >
                <img
                  src={gif.previewUrl}
                  alt={gif.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
                <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                  {gif.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--sl-canvas-border)] px-3 py-1.5 text-[10px] text-[var(--sl-text-muted)]">
        <span>Click a GIF to send</span>
        <span>Tip: /giphy &lt;search&gt; to shuffle</span>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(popover, document.body) : popover;
}
