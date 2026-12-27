import { useEffect, useRef, useState } from "react";
import { Check, Copy, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import {
  copyImageToClipboard,
  formatZoomPercent,
  LIGHTBOX_MAX_ZOOM,
  LIGHTBOX_MIN_ZOOM,
  rotateDegrees,
  stepZoom,
  wheelZoom,
} from "./imageLightbox";

interface ImageLightboxViewerProps {
  src: string;
  alt: string;
  zoomed: boolean;
}

interface TransformState {
  scale: number;
  rotation: number;
  panX: number;
  panY: number;
  dragging: boolean;
}

const INITIAL_TRANSFORM: TransformState = {
  scale: 1,
  rotation: 0,
  panX: 0,
  panY: 0,
  dragging: false,
};

/** Interactive image lightbox with scroll/pinch zoom, drag pan, 90° rotation, and Copy Image. */
export function ImageLightboxViewer({ src, alt, zoomed }: ImageLightboxViewerProps) {
  const [tx, setTx] = useState<TransformState>(INITIAL_TRANSFORM);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    setTx({ ...INITIAL_TRANSFORM, scale: zoomed ? 2 : 1 });
    setCopyStatus("idle");
  }, [src, zoomed]);

  const zoomIn = () => setTx((p) => ({ ...p, scale: stepZoom(p.scale, 1) }));
  const zoomOut = () =>
    setTx((p) => {
      const next = stepZoom(p.scale, -1);
      return { ...p, scale: next, panX: next <= 1 ? 0 : p.panX, panY: next <= 1 ? 0 : p.panY };
    });
  const rotateLeft = () => setTx((p) => ({ ...p, rotation: rotateDegrees(p.rotation, -90) }));
  const rotateRight = () => setTx((p) => ({ ...p, rotation: rotateDegrees(p.rotation, 90) }));
  const resetView = () => setTx(INITIAL_TRANSFORM);

  useKeyBindings([
    { key: "=", handler: zoomIn },
    { key: "+", handler: zoomIn },
    { key: "-", handler: zoomOut },
    { key: "0", handler: resetView },
    { key: "r", handler: rotateRight },
  ]);

  const handleCopy = async () => {
    const result = await copyImageToClipboard(src);
    setCopyStatus(result.ok ? "copied" : "error");
    window.setTimeout(() => setCopyStatus("idle"), 1800);
  };

  return (
    <div
      data-image-lightbox="true"
      onWheel={(e) => {
        e.preventDefault();
        setTx((p) => {
          const next = wheelZoom(p.scale, e.deltaY, e.ctrlKey);
          return {
            ...p,
            scale: next,
            panX: next <= 1 ? 0 : p.panX,
            panY: next <= 1 ? 0 : p.panY,
          };
        });
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || tx.scale <= 1) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: tx.panX, panY: tx.panY };
        setTx((p) => ({ ...p, dragging: true }));
      }}
      onPointerMove={(e) => {
        const origin = dragOriginRef.current;
        if (!origin) return;
        setTx((p) => ({
          ...p,
          panX: origin.panX + (e.clientX - origin.x),
          panY: origin.panY + (e.clientY - origin.y),
        }));
      }}
      onPointerUp={(e) => {
        if (!dragOriginRef.current) return;
        dragOriginRef.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setTx((p) => ({ ...p, dragging: false }));
      }}
      onDoubleClick={() =>
        setTx((p) =>
          p.scale > 1
            ? { ...p, scale: 1, panX: 0, panY: 0 }
            : { ...p, scale: 2, panX: 0, panY: 0 },
        )
      }
      className={`relative flex h-full w-full select-none items-center justify-center overflow-hidden p-4 ${
        tx.scale > 1 ? (tx.dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
      }`}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        data-lightbox-img="true"
        data-lightbox-zoom={formatZoomPercent(tx.scale)}
        data-lightbox-rotation={`${tx.rotation}°`}
        style={{
          transform: `translate3d(${tx.panX}px, ${tx.panY}px, 0) scale(${tx.scale}) rotate(${tx.rotation}deg)`,
          transition: tx.dragging ? "none" : "transform 140ms ease-out",
        }}
        className="max-h-full max-w-full rounded object-contain will-change-transform"
      />

      <div
        data-lightbox-controls="true"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/95 px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] shadow-xl backdrop-blur-sm"
      >
        <button
          type="button"
          data-lightbox-zoom-out="true"
          title="Zoom out (-)"
          disabled={tx.scale <= LIGHTBOX_MIN_ZOOM}
          onClick={zoomOut}
          className="rounded-full p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-lightbox-reset="true"
          title="Reset view (0)"
          onClick={resetView}
          className="min-w-[46px] rounded px-1.5 py-0.5 text-center font-mono text-[11px] font-medium hover:bg-[var(--sl-canvas-hover)]"
        >
          {formatZoomPercent(tx.scale)}
        </button>
        <button
          type="button"
          data-lightbox-zoom-in="true"
          title="Zoom in (+)"
          disabled={tx.scale >= LIGHTBOX_MAX_ZOOM}
          onClick={zoomIn}
          className="rounded-full p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-35"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[var(--sl-canvas-border)]" />

        <button
          type="button"
          data-lightbox-rotate-left="true"
          title="Rotate counter-clockwise"
          onClick={rotateLeft}
          className="rounded-full p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-lightbox-rotate-right="true"
          title="Rotate clockwise (R)"
          onClick={rotateRight}
          className="rounded-full p-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[var(--sl-canvas-border)]" />

        <button
          type="button"
          data-lightbox-copy="true"
          title="Copy image to clipboard"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          {copyStatus === "copied" ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--sl-presence-online)]" />
              <span className="text-[var(--sl-presence-online)]">Copied</span>
            </>
          ) : copyStatus === "error" ? (
            <span className="text-[var(--sl-danger-text)]">Copy failed</span>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
