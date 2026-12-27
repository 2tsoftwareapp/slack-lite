const MEDIA_CAP_KEY = "slacklite:storage:media-cap-mb";

export const MEDIA_CACHE_CAP_OPTIONS: ReadonlyArray<{ label: string; valueMb: number | null }> = [
  { label: "100 MB", valueMb: 100 },
  { label: "250 MB", valueMb: 250 },
  { label: "500 MB", valueMb: 500 },
  { label: "1 GB", valueMb: 1024 },
  { label: "Unlimited", valueMb: null },
];

export function loadMediaCacheCapMb(): number | null {
  if (typeof window === "undefined") return 500;
  try {
    const raw = window.localStorage.getItem(MEDIA_CAP_KEY);
    if (raw === null) return 500;
    if (raw === "unlimited") return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 500;
  } catch {
    return 500;
  }
}

export function saveMediaCacheCapMb(valueMb: number | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MEDIA_CAP_KEY, valueMb === null ? "unlimited" : String(valueMb));
  } catch {
    // Ignore storage errors.
  }
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
