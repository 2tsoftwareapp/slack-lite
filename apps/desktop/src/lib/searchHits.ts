import type { Message } from "@/types";

export const SLACK_RETENTION_DAYS = 90;

/** `slack` = only returned by Slack, `local` = only in local archive, `both` = found in both. */
export type SearchSource = "slack" | "local" | "both";

/**
 * - `official`: returned by Slack's own search (also cached locally).
 * - `local`: only in the local SQLite archive, still inside Slack's 90-day window.
 * - `archive`: only in the local archive and older than 90 days (Slack no longer serves it).
 */
export type SearchKind = "official" | "local" | "archive";
export type SearchScope = "all" | SearchKind;

export interface SearchHit {
  message: Message;
  source: SearchSource;
  kind: SearchKind;
  /** True when older than Slack's free-plan retention window. */
  archived: boolean;
}

const SLACK_OPERATOR = /^(in|from|to|before|after|on|during|has|is):/i;

export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

/** Query words used for local matching/highlighting (Slack operators are ignored locally). */
export function tokenizeQuery(query: string): string[] {
  const tokens = query
    .split(/\s+/)
    .filter((raw) => raw && !SLACK_OPERATOR.test(raw))
    .map((raw) => normalizeText(raw.replace(/^"|"$/g, "")))
    .filter(Boolean);
  return Array.from(new Set(tokens));
}

export function isArchived(ts: string, now: number = Date.now()): boolean {
  const ms = Number.parseFloat(ts) * 1000;
  return Number.isFinite(ms) && ms < now - SLACK_RETENTION_DAYS * 86_400_000;
}

export function kindOf(source: SearchSource, archived: boolean): SearchKind {
  if (source !== "local") return "official";
  return archived ? "archive" : "local";
}

const hitKey = (m: Message) => `${m.channelId}:${m.ts}`;

function buildHit(message: Message, source: SearchSource, now: number): SearchHit {
  const archived = isArchived(message.ts, now);
  return { message, source, archived, kind: kindOf(source, archived) };
}

/** Merges instant local results with official Slack results, de-duplicated, newest first. */
export function mergeSearchHits(
  local: Message[],
  live: Message[],
  now: number = Date.now(),
): SearchHit[] {
  const byKey = new Map<string, SearchHit>();
  for (const message of local) byKey.set(hitKey(message), buildHit(message, "local", now));
  for (const message of live) {
    const existing = byKey.get(hitKey(message));
    byKey.set(
      hitKey(message),
      buildHit({ ...existing?.message, ...message }, existing ? "both" : "slack", now),
    );
  }
  return Array.from(byKey.values()).sort(
    (a, b) => Number.parseFloat(b.message.ts) - Number.parseFloat(a.message.ts),
  );
}

export function filterHits(hits: SearchHit[], scope: SearchScope): SearchHit[] {
  return scope === "all" ? hits : hits.filter((h) => h.kind === scope);
}

/** Strips Slack mrkdwn markers so snippets can be highlighted as plain text. */
export function toPlainSnippet(text: string): string {
  return text
    .replace(/[\ue000\ue001]/g, "")
    .replace(/<([^|>]+)\|([^>]+)>/g, "$2")
    .replace(/<(https?:[^>]+)>/g, "$1")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/** Splits `text` so accent/case-insensitive query words can be highlighted. */
export function highlightSegments(text: string, tokens: string[]): HighlightSegment[] {
  if (tokens.length === 0 || !text) return [{ text, match: false }];
  // Fold per character so folded indexes stay aligned with the original text.
  const folded = Array.from(text).map((ch) => normalizeText(ch) || ch.toLowerCase());
  const flags = new Array<boolean>(folded.length).fill(false);
  const haystack = folded.join("");
  const offsets: number[] = [];
  folded.forEach((f, i) => f.split("").forEach(() => offsets.push(i)));

  for (const token of tokens) {
    let from = 0;
    for (;;) {
      const at = haystack.indexOf(token, from);
      if (at < 0) break;
      for (let k = at; k < at + token.length; k++) flags[offsets[k]] = true;
      from = at + token.length;
    }
  }

  const segments: HighlightSegment[] = [];
  Array.from(text).forEach((ch, i) => {
    const last = segments[segments.length - 1];
    if (last && last.match === flags[i]) last.text += ch;
    else segments.push({ text: ch, match: flags[i] });
  });
  return segments;
}

/** One-line snippet centered on the first match so hits deep in long messages stay visible. */
export function snippetAround(text: string, tokens: string[], max = 140): string {
  const plain = text.replace(/\s+/g, " ").trim();
  if (plain.length <= max) return plain;
  let offset = 0;
  for (const seg of highlightSegments(plain, tokens)) {
    if (seg.match) break;
    offset += seg.text.length;
  }
  if (offset >= plain.length) return `${plain.slice(0, max)}…`;
  const start = Math.max(0, offset - 32);
  return `${start > 0 ? "…" : ""}${plain.slice(start, start + max)}${
    start + max < plain.length ? "…" : ""
  }`;
}
