import { parseSlackText, splitSlackBlocks } from "./slackFormat";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildChipHtml(
  token: string,
  label: string,
  variant: "mention" | "channel" | "broadcast" | "slash",
): string {
  return `<span contenteditable="false" data-slack-token="${escapeHtml(token)}" class="sl-chip sl-chip-${variant}">${escapeHtml(label)}</span>`;
}

export function slackInlineTokenToHtml(
  token: string,
  customEmojis?: Record<string, string> | null,
): string {
  const m = token.match(
    /^<(@[A-Z0-9]+(?:\|[^>]+)?|#[A-Z0-9]+(?:\|[^>]+)?|!(?:here|channel|everyone)(?:\|[^>]+)?)>$/i,
  );
  if (m) {
    const inner = m[1];
    const [, label] = inner.slice(1).split("|");
    if (inner.startsWith("@"))
      return buildChipHtml(token, `@${label ?? inner.slice(1)}`, "mention");
    if (inner.startsWith("#"))
      return buildChipHtml(token, `#${label ?? inner.slice(1)}`, "channel");
    return buildChipHtml(token, `@${label ?? inner.slice(1)}`, "broadcast");
  }
  return inlineMrkdwnToHtml(token, customEmojis);
}

function inlineMrkdwnToHtml(text: string, customEmojis?: Record<string, string> | null): string {
  return parseSlackText(text)
    .map((tok) => {
      switch (tok.type) {
        case "bold":
          return `<strong>${escapeHtml(tok.value)}</strong>`;
        case "italic":
          return `<em>${escapeHtml(tok.value)}</em>`;
        case "strike":
          return `<s>${escapeHtml(tok.value)}</s>`;
        case "code":
          return `<code>${escapeHtml(tok.value)}</code>`;
        case "codeblock":
          return `<pre>${escapeHtml(tok.value)}</pre>`;
        case "link":
          return `<a href="${escapeHtml(tok.href)}">${escapeHtml(tok.label)}</a>`;
        case "broadcast": {
          const id = tok.label.replace(/^@/, "");
          return buildChipHtml(`<!${id}>`, tok.label, "broadcast");
        }
        case "subteam":
          return buildChipHtml(`<!subteam^${tok.id}|${tok.label}>`, tok.label, "mention");
        case "mention":
          return buildChipHtml(`<@${tok.label.replace(/^@/, "")}>`, tok.label, "mention");
        case "channel":
          return buildChipHtml(`<#${tok.label.replace(/^#/, "")}>`, tok.label, "channel");
        case "emoji":
          return escapeHtml(tok.value);
        case "custom_emoji": {
          const url = customEmojis?.[tok.name];
          if (url) {
            return `<img src="${escapeHtml(url)}" alt=":${escapeHtml(tok.name)}:" data-slack-token=":${escapeHtml(tok.name)}:" class="sl-inline-emoji" />`;
          }
          return escapeHtml(`:${tok.name}:`);
        }
        default:
          return escapeHtml(tok.value).replaceAll("\n", "<br>");
      }
    })
    .join("");
}

/**
 * Converts Slack mrkdwn (e.g. a saved draft) into rich HTML for the WYSIWYG composer.
 * Preserves exact `<@ID|Name>` and `<#ID|name>` tokens on chip elements.
 */
export function slackMrkdwnToEditorHtml(
  mrkdwn: string,
  customEmojis?: Record<string, string> | null,
): string {
  if (!mrkdwn) return "";

  // Preserve exact <@ID|Name> and <#ID|name> tokens before splitSlackBlocks/parseSlackText
  const preserved: string[] = [];
  const placeholdered = mrkdwn.replace(
    /<(@[A-Z0-9]+(?:\|[^>]+)?|#[A-Z0-9]+(?:\|[^>]+)?|!(?:here|channel|everyone)(?:\|[^>]+)?)>/gi,
    (full, inner: string) => {
      const idx = preserved.length;
      if (inner.startsWith("@")) {
        const [, label] = inner.slice(1).split("|");
        preserved.push(buildChipHtml(full, `@${label ?? inner.slice(1)}`, "mention"));
      } else if (inner.startsWith("#")) {
        const [, label] = inner.slice(1).split("|");
        preserved.push(buildChipHtml(full, `#${label ?? inner.slice(1)}`, "channel"));
      } else {
        const [, label] = inner.slice(1).split("|");
        preserved.push(buildChipHtml(full, `@${label ?? inner.slice(1)}`, "broadcast"));
      }
      return `\uE000${idx}\uE001`;
    },
  );

  const html = splitSlackBlocks(placeholdered)
    .map((block) => {
      if (block.kind === "quote") {
        return `<blockquote>${inlineMrkdwnToHtml(block.content, customEmojis)}</blockquote>`;
      }
      if (block.kind === "bullet_list") {
        const lis = block.content
          .split("\n")
          .map((item) => `<li>${inlineMrkdwnToHtml(item, customEmojis)}</li>`)
          .join("");
        return `<ul>${lis}</ul>`;
      }
      if (block.kind === "ordered_list") {
        const lis = block.content
          .split("\n")
          .map((item) => `<li>${inlineMrkdwnToHtml(item, customEmojis)}</li>`)
          .join("");
        return `<ol>${lis}</ol>`;
      }
      return `<div>${inlineMrkdwnToHtml(block.content, customEmojis)}</div>`;
    })
    .join("");

  return html.replace(/\uE000(\d+)\uE001/g, (_, idx) => preserved[Number(idx)] ?? "");
}

function serializeChildren(node: Node): string {
  let out = "";
  node.childNodes.forEach((child) => {
    out += serializeNode(child);
  });
  return out;
}

function serializeNode(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent ?? "").replaceAll("\u00A0", " ").replaceAll("\u200B", "");
  }
  if (node.nodeType !== 1) return "";
  const el = node as HTMLElement;

  const slackToken = el.getAttribute("data-slack-token");
  if (slackToken) return slackToken;

  const tag = el.tagName.toLowerCase();
  if (tag === "br") return "\n";

  if (tag === "strong" || tag === "b") {
    const inner = serializeChildren(el).trim();
    return inner ? `*${inner}*` : "";
  }
  if (tag === "em" || tag === "i") {
    const inner = serializeChildren(el).trim();
    return inner ? `_${inner}_` : "";
  }
  if (tag === "s" || tag === "del" || tag === "strike") {
    const inner = serializeChildren(el).trim();
    return inner ? `~${inner}~` : "";
  }
  if (tag === "code") {
    if (el.parentElement?.tagName.toLowerCase() === "pre") {
      return el.textContent ?? "";
    }
    const inner = (el.textContent ?? "").replaceAll("\u200B", "");
    return inner ? `\`${inner}\`` : "";
  }
  if (tag === "pre") {
    const inner = (el.textContent ?? "").replaceAll("\u200B", "").replace(/\n$/, "");
    return inner ? `\`\`\`\n${inner}\n\`\`\`\n` : "";
  }
  if (tag === "a") {
    const href = el.getAttribute("href")?.trim() ?? "";
    const label = serializeChildren(el).trim();
    if (!href) return label;
    return label && label !== href ? `<${href}|${label}>` : `<${href}>`;
  }
  if (tag === "blockquote") {
    const inner = serializeChildren(el).replace(/\n$/, "");
    return `${inner
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n")}\n`;
  }
  if (tag === "ul") {
    const items = Array.from(el.children)
      .filter((c) => c.tagName.toLowerCase() === "li")
      .map((li) => `• ${serializeChildren(li).replace(/\n$/, "")}`);
    return `${items.join("\n")}\n`;
  }
  if (tag === "ol") {
    const items = Array.from(el.children)
      .filter((c) => c.tagName.toLowerCase() === "li")
      .map((li, idx) => `${idx + 1}. ${serializeChildren(li).replace(/\n$/, "")}`);
    return `${items.join("\n")}\n`;
  }
  if (tag === "div" || tag === "p") {
    const inner = serializeChildren(el);
    if (inner === "\n") return "\n";
    return inner.endsWith("\n") ? inner : `${inner}\n`;
  }

  return serializeChildren(el);
}

/**
 * Serializes the WYSIWYG contenteditable DOM tree into clean Slack mrkdwn.
 */
export function editorDomToSlackMrkdwn(root: HTMLElement): string {
  const raw = serializeChildren(root);
  return raw.replace(/\n+$/, "");
}
