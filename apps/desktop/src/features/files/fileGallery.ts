import type { MessageFile } from "@/types";

export interface ResolvedGallery {
  items: MessageFile[];
  initialIndex: number;
}

/**
 * Resolves a deduplicated ordered gallery list and the starting index for `activeFile`.
 * Always guarantees `activeFile` is present even if `files` is omitted or stale.
 */
export function resolveGalleryItems(
  activeFile: MessageFile,
  files?: MessageFile[],
): ResolvedGallery {
  if (!files || files.length === 0) {
    return { items: [activeFile], initialIndex: 0 };
  }
  const seen = new Set<string>();
  const items: MessageFile[] = [];
  for (const item of files) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  const idx = items.findIndex((item) => item.id === activeFile.id);
  if (idx >= 0) {
    return { items, initialIndex: idx };
  }
  return { items: [activeFile, ...items], initialIndex: 0 };
}

/** Steps gallery index by `delta` with clean wrap-around across `[0, total - 1]`. */
export function stepGalleryIndex(current: number, delta: number, total: number): number {
  if (total <= 1) return 0;
  return (((current + delta) % total) + total) % total;
}
