import { normalizeText, tokenizeQuery, toPlainSnippet } from "@/lib/searchHits";
import type { Message } from "@/types";

/**
 * Finds all messages in the current channel matching every token in `query`
 * (accent- and case-insensitive across plain message text and attachment names).
 * Returns timestamps in chronological (oldest → newest) order.
 */
export function findChannelMatches(messages: Message[], query: string): string[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];
  const matches: string[] = [];
  for (const msg of messages) {
    if (msg.deleted) continue;
    const filesText = msg.files.map((f) => `${f.title ?? ""} ${f.name}`).join(" ");
    const haystack = normalizeText(`${toPlainSnippet(msg.text)} ${filesText}`);
    if (tokens.every((tok) => haystack.includes(tok))) {
      matches.push(msg.ts);
    }
  }
  return matches;
}

/** Steps circularly through `[0, total - 1]`. Returns `-1` when `total <= 0`. */
export function stepMatchIndex(current: number, total: number, delta: 1 | -1): number {
  if (total <= 0) return -1;
  const base = current < 0 || current >= total ? (delta > 0 ? -1 : 0) : current;
  return (base + delta + total) % total;
}
