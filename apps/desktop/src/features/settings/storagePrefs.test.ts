import { describe, expect, it } from "bun:test";
import { formatStorageBytes, loadMediaCacheCapMb, saveMediaCacheCapMb } from "./storagePrefs";

describe("storagePrefs", () => {
  it("formats byte sizes cleanly across B/KB/MB/GB", () => {
    expect(formatStorageBytes(0)).toBe("0 B");
    expect(formatStorageBytes(512)).toBe("512 B");
    expect(formatStorageBytes(1536)).toBe("1.5 KB");
    expect(formatStorageBytes(2 * 1024 * 1024)).toBe("2.0 MB");
  });

  it("persists and reloads media cache cap values", () => {
    const bag = new Map<string, string>();
    const prev = (globalThis as unknown as { window?: unknown }).window;
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => bag.get(k) ?? null,
        setItem: (k: string, v: string) => bag.set(k, v),
      },
    };
    try {
      saveMediaCacheCapMb(250);
      expect(loadMediaCacheCapMb()).toBe(250);
      saveMediaCacheCapMb(null);
      expect(loadMediaCacheCapMb()).toBeNull();
    } finally {
      (globalThis as unknown as { window?: unknown }).window = prev;
    }
  });
});
