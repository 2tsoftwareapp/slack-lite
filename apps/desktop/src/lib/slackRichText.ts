import type { JSONContent } from "@tiptap/react";
import { slackInlineFromNodes, slackInlineToNodes } from "./slackRichTextInline";

const BULLET = /^(\s*[•*-][ \t]+)(.*)$/;
const ORDERED = /^(\s*(\d+)\.[ \t]+)(.*)$/;
const QUOTE = /^((?:&gt;|>)[ \t]?)(.*)$/;
const FENCE = "```";

export function slackMrkdwnToDoc(
  mrkdwn: string,
  customEmojis?: Record<string, string> | null,
): JSONContent {
  const lines = mrkdwn.split("\n");
  const blocks: JSONContent[] = [];
  const paragraph = (value: string, attrs?: JSONContent["attrs"]): JSONContent => ({
    type: "paragraph",
    attrs,
    content: slackInlineToNodes(value, customEmojis),
  });

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.startsWith(FENCE)) {
      const opening = line.slice(FENCE.length);
      const sameLine = opening.endsWith(FENCE);
      const end = sameLine
        ? index
        : lines.findIndex((next, i) => i > index && next.endsWith(FENCE));
      if (end !== -1) {
        const raw = lines
          .slice(index, end + 1)
          .join("\n")
          .slice(FENCE.length, -FENCE.length);
        const fenceBefore = raw.startsWith("\n");
        const afterOpening = fenceBefore ? raw.slice(1) : raw;
        const fenceAfter = afterOpening.endsWith("\n");
        const code = fenceAfter ? afterOpening.slice(0, -1) : afterOpening;
        blocks.push({
          type: "codeBlock",
          attrs: { fenceBefore, fenceAfter },
          content: code ? [{ type: "text", text: code }] : [],
        });
        index = end;
        continue;
      }
    }

    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
    const quote = QUOTE.exec(line);
    const previous = blocks.at(-1);
    if (bullet || ordered) {
      const type = ordered ? "orderedList" : "bulletList";
      const item: JSONContent = {
        type: "listItem",
        attrs: { listPrefix: (ordered ?? bullet)![1] },
        content: [paragraph(ordered ? ordered[3] : bullet![2])],
      };
      if (previous?.type === type) previous.content!.push(item);
      else
        blocks.push({
          type,
          attrs: ordered ? { start: Number(ordered[2]) } : undefined,
          content: [item],
        });
    } else if (quote) {
      const content = paragraph(quote[2], { quotePrefix: quote[1] });
      if (previous?.type === "blockquote") previous.content!.push(content);
      else blocks.push({ type: "blockquote", content: [content] });
    } else {
      blocks.push(paragraph(line));
    }
  }
  return { type: "doc", content: blocks };
}

export function slackDocToMrkdwn(node: JSONContent): string {
  const content = node.content ?? [];
  switch (node.type) {
    case "paragraph":
      return slackInlineFromNodes(content);
    case "codeBlock":
      return (
        FENCE +
        (node.attrs?.fenceBefore === false ? "" : "\n") +
        content.map((child) => child.text ?? "").join("") +
        (node.attrs?.fenceAfter === false ? "" : "\n") +
        FENCE
      );
    case "blockquote":
      return content
        .map((child) =>
          slackDocToMrkdwn(child)
            .split("\n")
            .map((line) => (child.attrs?.quotePrefix ?? "> ") + line)
            .join("\n"),
        )
        .join("\n");
    case "bulletList":
    case "orderedList":
      return content
        .map((item, index) => {
          const ordered = node.type === "orderedList";
          const fallback = ordered ? `${(node.attrs?.start ?? 1) + index}. ` : "• ";
          const prefix = item.attrs?.listPrefix;
          const preserved = prefix && (ordered ? ORDERED : BULLET).test(prefix);
          return (preserved ? prefix : fallback) + slackDocToMrkdwn(item);
        })
        .join("\n");
    default:
      return content.map(slackDocToMrkdwn).join("\n");
  }
}
