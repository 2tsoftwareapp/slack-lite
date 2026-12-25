import { resolveSlackEmoji } from "./slackEmoji";

export type SlackToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "italic"; value: string }
  | { type: "strike"; value: string }
  | { type: "code"; value: string }
  | { type: "codeblock"; value: string }
  | { type: "link"; href: string; label: string }
  | { type: "mention"; label: string }
  | { type: "channel"; label: string }
  | { type: "emoji"; value: string };

export interface SlackBlock {
  kind: "quote" | "paragraph";
  content: string;
}

export function unescapeSlackEntities(raw: string): string {
  return raw
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

/**
 * Splits a Slack message into regular paragraphs and `&gt; ` / `> ` blockquote segments,
 * keeping fenced code blocks intact.
 */
export function splitSlackBlocks(raw: string): SlackBlock[] {
  if (!raw) return [];
  const lines = raw.split("\n");
  const blocks: SlackBlock[] = [];
  let inCodeFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
    }

    const quoteMatch = !inCodeFence ? line.match(/^(?:&gt;|>)\s?(.*)$/) : null;
    const kind: SlackBlock["kind"] = quoteMatch ? "quote" : "paragraph";
    const content = quoteMatch ? quoteMatch[1] : line;

    const prev = blocks[blocks.length - 1];
    if (prev && prev.kind === kind) {
      prev.content = `${prev.content}\n${content}`;
    } else {
      blocks.push({ kind, content });
    }
  }

  return blocks;
}

const TOKEN_PATTERN =
  /```([\s\S]*?)```|`([^`\n]+)`|<(https?:\/\/[^|>\s]+)(?:\|([^>]+))?>|<@([A-Z0-9]+)(?:\|([^>]+))?>|<#([A-Z0-9]+)(?:\|([^>]+))?>|\*([^*\n]+)\*|_([^_\n]+)_|~([^~\n]+)~|:([a-z0-9_+-]+(?:::[a-z0-9_-]+)?):/gi;

export function parseSlackText(raw: string): SlackToken[] {
  if (!raw) return [];
  const tokens: SlackToken[] = [];
  let cursor = 0;

  for (const match of raw.matchAll(TOKEN_PATTERN)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      tokens.push({
        type: "text",
        value: unescapeSlackEntities(raw.slice(cursor, start)),
      });
    }

    if (match[1] !== undefined) {
      tokens.push({ type: "codeblock", value: unescapeSlackEntities(match[1].trim()) });
    } else if (match[2] !== undefined) {
      tokens.push({ type: "code", value: unescapeSlackEntities(match[2]) });
    } else if (match[3] !== undefined) {
      const href = unescapeSlackEntities(match[3]);
      const label = unescapeSlackEntities(match[4] ?? match[3]);
      tokens.push({ type: "link", href, label });
    } else if (match[5] !== undefined) {
      tokens.push({ type: "mention", label: `@${match[6] ?? match[5]}` });
    } else if (match[7] !== undefined) {
      tokens.push({ type: "channel", label: `#${match[8] ?? match[7]}` });
    } else if (match[9] !== undefined) {
      tokens.push({ type: "bold", value: unescapeSlackEntities(match[9].replaceAll("`", "")) });
    } else if (match[10] !== undefined) {
      tokens.push({ type: "italic", value: unescapeSlackEntities(match[10]) });
    } else if (match[11] !== undefined) {
      tokens.push({ type: "strike", value: unescapeSlackEntities(match[11]) });
    } else if (match[12] !== undefined) {
      const emoji = resolveSlackEmoji(match[12]);
      if (emoji) {
        tokens.push({ type: "emoji", value: emoji });
      } else {
        tokens.push({ type: "text", value: match[0] });
      }
    }

    cursor = start + match[0].length;
  }

  if (cursor < raw.length) {
    tokens.push({
      type: "text",
      value: unescapeSlackEntities(raw.slice(cursor)),
    });
  }

  return tokens;
}
