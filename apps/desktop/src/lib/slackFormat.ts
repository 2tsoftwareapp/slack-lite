export type SlackToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "italic"; value: string }
  | { type: "strike"; value: string }
  | { type: "code"; value: string }
  | { type: "codeblock"; value: string }
  | { type: "link"; href: string; label: string }
  | { type: "mention"; label: string }
  | { type: "channel"; label: string };

export function unescapeSlackEntities(raw: string): string {
  return raw
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

const TOKEN_PATTERN =
  /```([\s\S]*?)```|`([^`\n]+)`|<(https?:\/\/[^|>\s]+)(?:\|([^>]+))?>|<@([A-Z0-9]+)(?:\|([^>]+))?>|<#([A-Z0-9]+)(?:\|([^>]+))?>|\*([^*\n]+)\*|_([^_\n]+)_|~([^~\n]+)~/g;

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
      tokens.push({ type: "bold", value: unescapeSlackEntities(match[9]) });
    } else if (match[10] !== undefined) {
      tokens.push({ type: "italic", value: unescapeSlackEntities(match[10]) });
    } else if (match[11] !== undefined) {
      tokens.push({ type: "strike", value: unescapeSlackEntities(match[11]) });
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
