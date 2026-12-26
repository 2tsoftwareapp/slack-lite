import { tauriApi } from "@/services/tauri";
import type { MessageFile } from "@/types";
import { decodeBase64ToBytes, resolvePreviewMime } from "./fileKind";

const MAX_CACHE_ENTRIES = 32;
const blobUrlCache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();

export function clearImagePreviewCache(): void {
  for (const url of blobUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  blobUrlCache.clear();
}

export function getCachedImageBlobUrl(key: string): string | null {
  const existing = blobUrlCache.get(key);
  if (!existing) return null;
  // Refresh LRU order
  blobUrlCache.delete(key);
  blobUrlCache.set(key, existing);
  return existing;
}

/**
 * Fetches a Slack-authenticated image/thumbnail via Rust IPC and caches its blob URL
 * so virtualized chat scrolling never re-downloads the same image.
 */
export function loadAuthenticatedImageUrl(
  workspaceId: string,
  file: Pick<MessageFile, "id" | "name" | "mimetype" | "filetype" | "thumbUrl" | "urlPrivate">,
  preferFull = false,
): Promise<string> {
  const targetUrl = preferFull
    ? file.urlPrivate || file.thumbUrl
    : file.thumbUrl || file.urlPrivate;
  if (!targetUrl) {
    return Promise.reject(new Error("No image URL available"));
  }

  const cacheKey = `${workspaceId}:${targetUrl}`;
  const cached = getCachedImageBlobUrl(cacheKey);
  if (cached) return Promise.resolve(cached);

  const existingPromise = inflight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const promise = tauriApi
    .fetchFilePreview(workspaceId, targetUrl)
    .then((res) => {
      const bytes = decodeBase64ToBytes(res.bytesBase64);
      const mime = res.contentType?.startsWith("image/")
        ? res.contentType.split(";")[0].trim()
        : resolvePreviewMime(file, res.contentType);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
      const url = URL.createObjectURL(blob);

      if (blobUrlCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = blobUrlCache.keys().next().value;
        if (oldestKey) {
          const oldestUrl = blobUrlCache.get(oldestKey);
          if (oldestUrl) URL.revokeObjectURL(oldestUrl);
          blobUrlCache.delete(oldestKey);
        }
      }
      blobUrlCache.set(cacheKey, url);
      return url;
    })
    .finally(() => {
      inflight.delete(cacheKey);
    });

  inflight.set(cacheKey, promise);
  return promise;
}
