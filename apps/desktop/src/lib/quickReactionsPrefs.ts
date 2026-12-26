export type QuickReactionTuple = [string, string, string];
export type QuickReactionSlotIndex = 0 | 1 | 2;

export const DEFAULT_QUICK_REACTIONS: Readonly<QuickReactionTuple> = [
  "+1",
  "eyes",
  "white_check_mark",
];

const QUICK_REACTIONS_KEY = "slacklite:quick-reactions";
const QUICK_REACTIONS_ENABLED_KEY = "slacklite:quick-reactions-enabled";

export function normalizeShortcode(raw: string): string {
  return raw.trim().replace(/^:+|:+$/g, "");
}

export function parseQuickReactions(raw: string | null): QuickReactionTuple {
  if (!raw) return [...DEFAULT_QUICK_REACTIONS];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== 3) {
      return [...DEFAULT_QUICK_REACTIONS];
    }
    const normalized = parsed.map((item) =>
      typeof item === "string" ? normalizeShortcode(item) : "",
    );
    if (normalized.some((code) => !code)) {
      return [...DEFAULT_QUICK_REACTIONS];
    }
    if (new Set(normalized).size !== 3) {
      return [...DEFAULT_QUICK_REACTIONS];
    }
    return [normalized[0], normalized[1], normalized[2]];
  } catch {
    return [...DEFAULT_QUICK_REACTIONS];
  }
}

export function loadQuickReactions(): QuickReactionTuple {
  if (typeof window === "undefined") return [...DEFAULT_QUICK_REACTIONS];
  try {
    return parseQuickReactions(window.localStorage.getItem(QUICK_REACTIONS_KEY));
  } catch {
    return [...DEFAULT_QUICK_REACTIONS];
  }
}

export function saveQuickReactions(reactions: QuickReactionTuple): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUICK_REACTIONS_KEY, JSON.stringify(reactions));
  } catch {
    // Ignore storage errors.
  }
}

export function loadQuickReactionsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(QUICK_REACTIONS_ENABLED_KEY) !== "false";
  } catch {
    return true;
  }
}

export function saveQuickReactionsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUICK_REACTIONS_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage errors.
  }
}

export function updateQuickReactionSlot(
  current: QuickReactionTuple,
  index: QuickReactionSlotIndex,
  rawShortcode: string,
): QuickReactionTuple {
  const normalized = normalizeShortcode(rawShortcode);
  if (!normalized || current[index] === normalized) {
    return current;
  }
  const next: QuickReactionTuple = [current[0], current[1], current[2]];
  const existingIdx = next.indexOf(normalized);
  if (existingIdx !== -1 && existingIdx !== index) {
    next[existingIdx] = current[index];
  }
  next[index] = normalized;
  return next;
}

export function isDefaultQuickReactions(
  reactions: Readonly<QuickReactionTuple>,
): boolean {
  return (
    reactions[0] === DEFAULT_QUICK_REACTIONS[0] &&
    reactions[1] === DEFAULT_QUICK_REACTIONS[1] &&
    reactions[2] === DEFAULT_QUICK_REACTIONS[2]
  );
}
