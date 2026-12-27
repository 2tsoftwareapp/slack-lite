import { detectSuggestTrigger, type SuggestTrigger } from "./composerSuggest";
import { buildChipHtml } from "./slackRichText";

export interface CaretTriggerMatch {
  trigger: SuggestTrigger;
  node: Text;
}

export function getEditorRange(root: HTMLElement): Range | null {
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
  variant: "mention" | "channel" | "broadcast" | "slash",
): void {
  const nodes = [
    ...htmlToFragmentNodes(buildChipHtml(token, label, variant)),
    document.createTextNode("\u00A0"),
  ];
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
