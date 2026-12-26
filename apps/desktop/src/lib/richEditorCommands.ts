import type { FormatAction } from "./composerFormat";
import { detectSuggestTrigger, type SuggestTrigger } from "./composerSuggest";
import { buildChipHtml } from "./slackRichText";

export interface CaretTriggerMatch {
  trigger: SuggestTrigger;
  node: Text;
}

function getEditorRange(root: HTMLElement): Range | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  return root.contains(range.commonAncestorContainer) ? range : null;
}

export function ensureEditorCaret(root: HTMLElement): Range {
  root.focus();
  const existing = getEditorRange(root);
  if (existing) return existing;
  const range = document.createRange();
  range.selectNodeContents(root);
  range.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  return range;
}

export function getCaretTrigger(root: HTMLElement): CaretTriggerMatch | null {
  const range = getEditorRange(root);
  if (!range || !range.collapsed) return null;
  if (range.startContainer.nodeType !== 3) return null;
  const textNode = range.startContainer as Text;
  const text = textNode.data.replaceAll("\u00A0", " ");
  const trigger = detectSuggestTrigger(text, range.startOffset);
  return trigger ? { trigger, node: textNode } : null;
}

export function insertNodesAtRange(range: Range, nodes: Node[]): void {
  range.deleteContents();
  let lastInserted: Node | null = null;
  for (const node of nodes) {
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    lastInserted = node;
  }
  const sel = window.getSelection();
  if (sel && lastInserted) {
    const next = document.createRange();
    if (lastInserted.nodeType === 3) {
      next.setStart(lastInserted, (lastInserted as Text).data.length);
    } else {
      next.setStartAfter(lastInserted);
    }
    next.collapse(true);
    sel.removeAllRanges();
    sel.addRange(next);
  }
}

export function htmlToFragmentNodes(html: string): Node[] {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  return Array.from(tpl.content.childNodes);
}

export function insertChipAtRange(
  range: Range,
  token: string,
  label: string,
  variant: "mention" | "channel" | "broadcast",
): void {
  const nodes = [...htmlToFragmentNodes(buildChipHtml(token, label, variant)), document.createTextNode("\u00A0")];
  insertNodesAtRange(range, nodes);
}

export function insertHtmlAtCaret(root: HTMLElement, html: string, addTrailingSpace = false): void {
  const range = ensureEditorCaret(root);
  const nodes = htmlToFragmentNodes(html);
  if (addTrailingSpace) nodes.push(document.createTextNode("\u00A0"));
  insertNodesAtRange(range, nodes);
}

export function insertPlainTextAtCaret(root: HTMLElement, text: string): void {
  const range = ensureEditorCaret(root);
  insertNodesAtRange(range, [document.createTextNode(text)]);
}

const HTTP_URL_RE = /^https?:\/\/[^\s<>"']+$/i;

export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!HTTP_URL_RE.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  strike: boolean;
  ordered: boolean;
  bullet: boolean;
  code: boolean;
  codeblock: boolean;
  quote: boolean;
}

export const EMPTY_ACTIVE_FORMATS: ActiveFormats = {
  bold: false,
  italic: false,
  strike: false,
  ordered: false,
  bullet: false,
  code: false,
  codeblock: false,
  quote: false,
};

export function queryActiveFormats(root: HTMLElement): ActiveFormats {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !root.contains(sel.anchorNode)) {
    return EMPTY_ACTIVE_FORMATS;
  }
  const hasAncestor = (tag: string): boolean => {
    let cur: Node | null = sel.anchorNode;
    while (cur && cur !== root) {
      if (cur.nodeType === 1 && (cur as HTMLElement).tagName.toLowerCase() === tag) return true;
      cur = cur.parentNode;
    }
    return false;
  };
  return {
    bold: document.queryCommandState("bold"),
    italic: document.queryCommandState("italic"),
    strike: document.queryCommandState("strikeThrough"),
    ordered: document.queryCommandState("insertOrderedList"),
    bullet: document.queryCommandState("insertUnorderedList"),
    code: hasAncestor("code"),
    codeblock: hasAncestor("pre"),
    quote: hasAncestor("blockquote"),
  };
}

export function saveEditorRange(root: HTMLElement): Range | null {
  const range = getEditorRange(root);
  return range ? range.cloneRange() : null;
}

export function restoreEditorRange(root: HTMLElement, saved: Range | null): Range {
  root.focus();
  if (saved && root.contains(saved.commonAncestorContainer)) {
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(saved);
    return saved;
  }
  return ensureEditorCaret(root);
}

export function insertLinkAtRange(
  root: HTMLElement,
  saved: Range | null,
  url: string,
  label: string,
): void {
  const range = restoreEditorRange(root, saved);
  const a = document.createElement("a");
  a.href = url;
  a.textContent = label;
  insertNodesAtRange(range, [a, document.createTextNode("\u200B")]);
}

export function wrapSelectionWithLink(root: HTMLElement, url: string, label: string): void {
  const range = ensureEditorCaret(root);
  const a = document.createElement("a");
  a.href = url;
  a.textContent = label;
  // Zero-width space breaks out of the <a> element in WebKit without adding a visible space;
  // stripped automatically by editorDomToSlackMrkdwn.
  insertNodesAtRange(range, [a, document.createTextNode("\u200B")]);
}

function wrapSelectionWithTag(root: HTMLElement, tagName: "code" | "pre" | "blockquote", fallback: string): void {
  const range = ensureEditorCaret(root);
  const selected = range.toString();
  const el = document.createElement(tagName);
  el.textContent = selected || fallback;
  const trailing = tagName === "code" ? document.createTextNode("\u00A0") : document.createElement("br");
  insertNodesAtRange(range, [el, trailing]);
}

export function applyRichFormat(root: HTMLElement, action: FormatAction): void {
  ensureEditorCaret(root);
  switch (action) {
    case "bold":
      document.execCommand("bold");
      return;
    case "italic":
      document.execCommand("italic");
      return;
    case "strike":
      document.execCommand("strikeThrough");
      return;
    case "bullet":
      document.execCommand("insertUnorderedList");
      return;
    case "ordered":
      document.execCommand("insertOrderedList");
      return;
    case "code":
      wrapSelectionWithTag(root, "code", "code");
      return;
    case "codeblock":
      wrapSelectionWithTag(root, "pre", "code");
      return;
    case "quote":
      wrapSelectionWithTag(root, "blockquote", "quote");
      return;
    case "link":
      return;
  }
}

export function getSelectedTextInEditor(root: HTMLElement): string {
  const range = getEditorRange(root);
  return range ? range.toString() : "";
}

export function applySuggestionAtCaret(
  match: CaretTriggerMatch,
  item: {
    label: string;
    replacement: string;
    emoji?: string;
    iconUrl?: string | null;
    isBroadcast?: boolean;
  },
): void {
  const { trigger, node } = match;
  const range = document.createRange();
  range.setStart(node, trigger.start);
  range.setEnd(node, Math.min(trigger.end, node.data.length));

  const token = item.replacement.trim();
  if (trigger.kind === "mention") {
    const label = item.isBroadcast ? item.label : `@${item.label}`;
    insertChipAtRange(range, token, label, item.isBroadcast ? "broadcast" : "mention");
    return;
  }
  if (trigger.kind === "channel") {
    insertChipAtRange(range, token, `#${item.label}`, "channel");
    return;
  }
  if (trigger.kind === "emoji") {
    if (item.emoji) {
      insertNodesAtRange(range, [document.createTextNode(`${item.emoji} `)]);
      return;
    }
    if (item.iconUrl) {
      const html = `<img src="${item.iconUrl}" alt="${item.label}" data-slack-token="${token}" class="sl-inline-emoji" />`;
      insertNodesAtRange(range, [...htmlToFragmentNodes(html), document.createTextNode("\u00A0")]);
      return;
    }
  }
  insertNodesAtRange(range, [document.createTextNode(item.replacement)]);
}
