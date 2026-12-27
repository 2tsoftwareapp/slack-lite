export const LIGHTBOX_MIN_ZOOM = 0.25;
export const LIGHTBOX_MAX_ZOOM = 5;
export const LIGHTBOX_ZOOM_STEP = 0.25;

export function clampZoom(scale: number): number {
  const clamped = Math.min(LIGHTBOX_MAX_ZOOM, Math.max(LIGHTBOX_MIN_ZOOM, scale));
  return Math.round(clamped * 100) / 100;
}

export function stepZoom(scale: number, direction: 1 | -1): number {
  return clampZoom(scale + direction * LIGHTBOX_ZOOM_STEP);
}

/** Computes next zoom level from mouse wheel or trackpad pinch (`ctrlKey === true`). */
export function wheelZoom(scale: number, deltaY: number, isPinch: boolean): number {
  if (deltaY === 0) return scale;
  const factor = isPinch ? 0.012 : 0.002;
  const next = scale * Math.exp(-deltaY * factor);
  return clampZoom(next);
}

/** Rotates angle in 90-degree increments normalized to `[0, 360)`. */
export function rotateDegrees(current: number, delta: 90 | -90): number {
  return (((current + delta) % 360) + 360) % 360;
}

export function formatZoomPercent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}

/**
 * Copies the displayed image to the system clipboard as PNG (via canvas conversion
 * when needed so JPEG/WebP/GIF images copy reliably across Chromium/WebKit).
 */
export async function copyImageToClipboard(
  src: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === "undefined"
  ) {
    return { ok: false, error: "Image clipboard is not available in this browser." };
  }
  try {
    const res = await fetch(src);
    const rawBlob = await res.blob();
    const pngBlob = rawBlob.type === "image/png" ? rawBlob : await convertBlobToPng(rawBlob);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to copy image";
    return { ok: false, error: message };
  }
}

async function convertBlobToPng(blob: Blob): Promise<Blob> {
  const bitmapUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image for clipboard"));
      el.src = bitmapUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width || 1;
    canvas.height = img.naturalHeight || img.height || 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");
    ctx.drawImage(img, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((out) => {
        if (out) resolve(out);
        else reject(new Error("PNG encoding failed"));
      }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
