import type { JSONContent } from "@tiptap/react";
import { resolveSlackEmoji } from "./slackEmoji";
import { unescapeSlackEntities } from "./slackFormat";

const INLINE =
  /(?<code>`[^`\n]+`)|(?<angle><(?:[@#!][^>\n]+|(?:https?:\/\/|mailto:)[^>\n]+)>)|(?<emoji>:[a-z0-9_+-]+(?:::[a-z0-9_-]+)?:)|(?<bold>\*[^*\n]+\*)|(?<italic>(?<![a-z0-9])_[^_\n]+_(?![a-z0-9]))|(?<strike>~[^~\n]+~)/gi;
const TOKEN = /^<(@|#|!)(?:subteam\^)?([a-z0-9_]+)(?:\|([^>]+))?>$/i;
const LINK = /^<((?:https?:\/\/|mailto:)[^|>\s]+)(?:\|([^>]*))?>$/i;
const EMOJI = /^:([a-z0-9_+-]+(?:::[a-z0-9_-]+)?):$/i;

export function slackToken(
  token: string,
  customEmojis?: Record<string, string> | null,
): JSONContent | null {
  const match = TOKEN.exec(token);
  if (match) {
    const [, sigil, id, label = id] = match;
    const variant =
      sigil === "#"
        ? "channel"
        : sigil === "!" && !token.startsWith("<!subteam^")
          ? "broadcast"
          : "mention";
    const prefix = sigil === "#" ? "#" : "@";
    const display = unescapeSlackEntities(label);
    return {
      type: "slackToken",
      attrs: { token, label: display.startsWith(prefix) ? display : prefix + display, variant },
    };
  }
  const emoji = EMOJI.exec(token);
  if (emoji) {
    const name = emoji[1];
    return {
      type: "slackToken",
      attrs: {
        token,
        label: resolveSlackEmoji(name) ?? token,
        variant: "emoji",
        src: customEmojis?.[name] ?? null,
      },
    };
  }
  return null;
}

type Mark = NonNullable<JSONContent["marks"]>[number];

export function slackInlineToNodes(
  text: string,
  customEmojis?: Record<string, string> | null,
  marks: Mark[] = [],
): JSONContent[] {
  const nodes: JSONContent[] = [];
  const add = (value: string, applied = marks) => {
    if (value) nodes.push({ type: "text", text: value, marks: applied });
  };
  let cursor = 0;
  for (const match of text.matchAll(INLINE)) {
    const value = match[0];
    add(text.slice(cursor, match.index));
    cursor = match.index + value.length;
    const type = Object.keys(match.groups!).find((key) => match.groups![key] !== undefined)!;
    if (type === "angle" || type === "emoji") {
      const token = slackToken(value, customEmojis);
      const link = LINK.exec(value);
      if (token) nodes.push({ ...token, marks });
      else if (link && (link[2] ?? link[1])) {
        const [, sourceHref, label] = link;
        const href = unescapeSlackEntities(sourceHref);
        add(label ?? sourceHref, [
          ...marks,
          { type: "link", attrs: { href, sourceHref, explicitLabel: label !== undefined } },
        ]);
      } else add(value);
    } else {
      const applied = [...marks, { type, attrs: { depth: marks.length } }];
      const inner = value.slice(1, -1);
      if (type === "code") add(inner, applied);
      else nodes.push(...slackInlineToNodes(inner, customEmojis, applied));
    }
  }
  add(text.slice(cursor));
  return nodes;
}

const DELIMITERS: Record<string, string> = { bold: "*", italic: "_", strike: "~", code: "`" };

export function slackInlineFromNodes(nodes: JSONContent[]): string {
  let out = "";
  const open: { mark: Mark; bodyStart: number }[] = [];
  const closeTo = (depth: number) => {
    while (open.length > depth) {
      const { mark, bodyStart } = open.pop()!;
      if (mark.type === "link") {
        const href = mark.attrs?.sourceHref ?? mark.attrs?.href;
        const label = out.slice(bodyStart);
        if (href) {
          out =
            out.slice(0, bodyStart) +
            (label === href && !mark.attrs?.explicitLabel ? `<${href}>` : `<${href}|${label}>`);
        }
      } else out += DELIMITERS[mark.type];
    }
  };

  for (const node of nodes) {
    const marks =
      node.type === "hardBreak"
        ? []
        : (node.marks ?? [])
            .filter((mark) => mark.type === "link" || mark.type in DELIMITERS)
            .sort(
              (a, b) =>
                (a.attrs?.depth ?? (a.type === "link" ? Infinity : 0)) -
                (b.attrs?.depth ?? (b.type === "link" ? Infinity : 0)),
            );
    let shared = 0;
    while (
      shared < marks.length &&
      shared < open.length &&
      JSON.stringify(open[shared].mark) === JSON.stringify(marks[shared])
    ) {
      shared++;
    }
    closeTo(shared);
    for (const mark of marks.slice(shared)) {
      if (mark.type !== "link") out += DELIMITERS[mark.type];
      open.push({ mark, bodyStart: out.length });
    }
    if (node.type === "hardBreak") out += "\n";
    else if (node.type === "slackToken") out += node.attrs?.token ?? "";
    else out += node.text ?? "";
  }
  closeTo(0);
  return out;
}
