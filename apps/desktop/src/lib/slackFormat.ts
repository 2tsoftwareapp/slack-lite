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
  | { type: "subteam"; id: string; label: string }
  | { type: "broadcast"; label: string }
  | { type: "channel"; label: string }
  | { type: "emoji"; value: string }
  | { type: "custom_emoji"; name: string };

export interface SlackBlock {
  kind: "quote" | "bullet_list" | "ordered_list" | "heading" | "table" | "divider" | "paragraph";
  content: string;
}

export function unescapeSlackEntities(raw: string): string {
  return raw
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

/**
 * If a message was truncated mid-code-block (odd number of ``` fences),
 * closes the open fence so the visible slice still renders as a code block.
 */
export function closeTruncatedCodeFence(raw: string): string {
  const count = (raw.match(/```/g) ?? []).length;
  return count % 2 === 1 ? `${raw}\n\`\`\`` : raw;
}

/**
 * Splits a Slack message into paragraphs, `&gt; ` / `> ` blockquotes,
 * bulleted lists (`• `, `- `, `* `), and ordered lists (`1. `),
 * keeping fenced code blocks intact even when fences share a line with text.
 */
export function splitSlackBlocks(raw: string): SlackBlock[] {
  if (!raw) return [];
  const lines = raw.split("\n");
  const blocks: SlackBlock[] = [];
  let inCodeFence = false;

  for (const line of lines) {
    const fenceCount = (line.match(/```/g) ?? []).length;
    const isCodeLine = inCodeFence || fenceCount > 0;
    if (fenceCount % 2 === 1) {
      inCodeFence = !inCodeFence;
    }

    let kind: SlackBlock["kind"] = "paragraph";
    let content = line;

    if (!isCodeLine) {
      const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
      const dividerMatch = /^---+$/.test(line.trim());
      const tableMatch = /^\s*\|.+\|\s*$/.test(line);
      const quoteMatch = !headingMatch && !tableMatch ? line.match(/^(?:&gt;|>)\s?(.*)$/) : null;
      const bulletMatch =
        !headingMatch && !tableMatch && !quoteMatch ? line.match(/^\s*(?:•|-|\*)\s+(.+)$/) : null;
      const orderedMatch =
        !headingMatch && !tableMatch && !quoteMatch && !bulletMatch
          ? line.match(/^\s*\d+\.\s+(.+)$/)
          : null;

      if (headingMatch) {
        kind = "heading";
        content = headingMatch[1];
      } else if (dividerMatch) {
        kind = "divider";
        content = "";
      } else if (tableMatch) {
        kind = "table";
        content = line.trim();
      } else if (quoteMatch) {
        kind = "quote";
        content = quoteMatch[1];
      } else if (bulletMatch) {
        kind = "bullet_list";
        content = bulletMatch[1];
      } else if (orderedMatch) {
        kind = "ordered_list";
        content = orderedMatch[1];
      }
    }

    const prev = blocks[blocks.length - 1];
    if (
      prev &&
      prev.kind === kind &&
      kind !== "heading" &&
      kind !== "divider"
    ) {
      prev.content = `${prev.content}\n${content}`;
    } else {
      blocks.push({ kind, content });
    }
  }

  return blocks;
}

const TOKEN_PATTERN =
  /```([\s\S]*?)```|`([^`\n]+)`|<((?:https?:\/\/|mailto:)[^|>\s]+)(?:\|([^>]+))?>|<!subteam\^([A-Z0-9_]+)(?:\|([^>]+))?>|<!(here|channel|everyone)(?:\|([^>]+))?>|<@([A-Z0-9_]+)(?:\|([^>]+))?>|<#([A-Z0-9_]+)(?:\|([^>]+))?>|<([^@#!>\s][^|>\s]*)\|([^>]+)>|\*([^*\n]+)\*|(?<![A-Za-z0-9])_([^_\n]+)_(?![A-Za-z0-9])|~([^~\n]+)~|:([a-z0-9_+-]+(?:::[a-z0-9_-]+)?):/gi;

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
      const rawLabel = unescapeSlackEntities(match[6] ?? match[5]);
      tokens.push({
        type: "subteam",
        id: match[5],
        label: rawLabel.startsWith("@") ? rawLabel : `@${rawLabel}`,
      });
    } else if (match[7] !== undefined) {
      tokens.push({ type: "broadcast", label: `@${match[8] ?? match[7]}` });
    } else if (match[9] !== undefined) {
      tokens.push({ type: "mention", label: `@${match[10] ?? match[9]}` });
    } else if (match[11] !== undefined) {
      tokens.push({ type: "channel", label: `#${match[12] ?? match[11]}` });
    } else if (match[13] !== undefined) {
      // Non-HTTP relative link like <.claude/foo.md|plan T_00011>: display label like official Slack
      tokens.push({ type: "text", value: unescapeSlackEntities(match[14]) });
    } else if (match[15] !== undefined) {
      tokens.push({ type: "bold", value: unescapeSlackEntities(match[15].replaceAll("`", "")) });
    } else if (match[16] !== undefined) {
      tokens.push({ type: "italic", value: unescapeSlackEntities(match[16]) });
    } else if (match[17] !== undefined) {
      tokens.push({ type: "strike", value: unescapeSlackEntities(match[17]) });
    } else if (match[18] !== undefined) {
      const emoji = resolveSlackEmoji(match[18]);
      if (emoji) {
        tokens.push({ type: "emoji", value: emoji });
      } else {
        tokens.push({ type: "custom_emoji", name: match[18] });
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
