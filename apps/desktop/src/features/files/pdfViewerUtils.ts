export const PDF_MIN_ZOOM = 0.5;
export const PDF_MAX_ZOOM = 3;
export const PDF_ZOOM_STEP = 0.25;

export interface PdfSearchMatch {
  page: number;
  count: number;
  snippet: string;
}

export function clampPdfZoom(scale: number): number {
  const clamped = Math.min(PDF_MAX_ZOOM, Math.max(PDF_MIN_ZOOM, scale));
  return Math.round(clamped * 100) / 100;
}

export function stepPdfZoom(scale: number, dir: 1 | -1): number {
  return clampPdfZoom(scale + dir * PDF_ZOOM_STEP);
}

export function clampPdfPage(page: number, totalPages: number): number {
  if (totalPages <= 0) return 1;
  return Math.min(totalPages, Math.max(1, Math.floor(page)));
}

export function rotatePdfDegrees(current: number, delta: 90 | -90): number {
  return (((current + delta) % 360) + 360) % 360;
}

/** Case-insensitive full-text search across extracted PDF page strings. */
export function findPdfTextMatches(pageTexts: string[], rawQuery: string): PdfSearchMatch[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const matches: PdfSearchMatch[] = [];

  for (let i = 0; i < pageTexts.length; i += 1) {
    const text = pageTexts[i] ?? "";
    const lower = text.toLowerCase();
    let count = 0;
    let firstIdx = -1;
    let pos = 0;
    while (pos < lower.length) {
      const hit = lower.indexOf(q, pos);
      if (hit === -1) break;
      if (firstIdx === -1) firstIdx = hit;
      count += 1;
      pos = hit + q.length;
    }
    if (count > 0) {
      const start = Math.max(0, firstIdx - 36);
      const end = Math.min(text.length, firstIdx + q.length + 52);
      const prefix = start > 0 ? "…" : "";
      const suffix = end < text.length ? "…" : "";
      const snippet = `${prefix}${text.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
      matches.push({ page: i + 1, count, snippet });
    }
  }
  return matches;
}
