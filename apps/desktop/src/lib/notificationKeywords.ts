import { z } from "zod";
import { normalizeText, toPlainSnippet } from "./searchHits";

const KEYWORDS_STORAGE_PREFIX = "slacklite:notif-keywords:";
const MAX_KEYWORDS = 50;

export const keywordInputSchema = z.object({
  input: z
    .string()
    .trim()
    .min(1, "Enter at least one keyword or phrase")
    .max(200, "Keep input under 200 characters"),
});

/** Splits comma- or newline-separated keywords, trims, and deduplicates case-insensitively. */
export function parseKeywordInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,\n]+/)) {
    const clean = part.trim().replace(/\s+/g, " ");
    if (!clean) continue;
    const key = normalizeText(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

export function mergeKeywords(existing: string[], added: string[]): string[] {
  const seen = new Set(existing.map((k) => normalizeText(k)));
  const next = [...existing];
  for (const kw of added) {
    const key = normalizeText(kw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    next.push(kw);
    if (next.length >= MAX_KEYWORDS) break;
  }
  return next;
}

export function loadNotificationKeywords(workspaceId: string | null | undefined): string[] {
  if (typeof window === "undefined") return [];
  const key = `${KEYWORDS_STORAGE_PREFIX}${workspaceId || "global"}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parseKeywordInput(parsed.filter((v): v is string => typeof v === "string").join(","));
  } catch {
    return [];
  }
}

export function saveNotificationKeywords(
  workspaceId: string | null | undefined,
  keywords: string[],
): string[] {
  const clean = mergeKeywords([], keywords);
  if (typeof window === "undefined") return clean;
  const key = `${KEYWORDS_STORAGE_PREFIX}${workspaceId || "global"}`;
  try {
    window.localStorage.setItem(key, JSON.stringify(clean));
  } catch {
    // Ignore storage errors.
  }
  return clean;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Returns the first matching keyword/phrase (accent- and case-insensitive, word-boundary safe),
 * or `null` if none match.
 */
export function matchNotificationKeyword(text: string, keywords: string[]): string | null {
  if (!text || keywords.length === 0) return null;
  const haystack = normalizeText(toPlainSnippet(text));
  if (!haystack) return null;

  for (const kw of keywords) {
    const needle = normalizeText(kw);
    if (!needle) continue;
    const pattern = new RegExp(`(^|[^a-z0-9_])${escapeRegExp(needle)}(?=$|[^a-z0-9_])`, "i");
    if (pattern.test(haystack)) return kw;
  }
  return null;
}
