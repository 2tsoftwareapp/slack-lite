import { useCallback, useState } from "react";

const RECENT_KEY = "slacklite:recent-searches";
const MAX_RECENT = 8;

function readRecent(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** Recent search phrases (UI convenience only; never contains message content). */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>(readRecent);

  const persist = (next: string[]) => {
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  };

  const remember = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    persist([trimmed, ...readRecent().filter((q) => q !== trimmed)].slice(0, MAX_RECENT));
  }, []);

  const clear = useCallback(() => persist([]), []);

  return { recent, remember, clear };
}
