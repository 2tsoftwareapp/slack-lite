import { Fragment, Slice } from "@tiptap/pm/model";
import type { Editor, JSONContent } from "@tiptap/react";
import { detectSuggestTrigger } from "./composerSuggest";

export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!/^https?:\/\/[^\s<>"']+$/i.test(trimmed)) return false;
  try {
    return Boolean(new URL(trimmed).hostname);
  } catch {
    return false;
  }
}

export function pasteSlackEditorText(editor: Editor, value: string): void {
  const text = value.replace(/\r\n?/g, "\n");
  const { selection, tr, schema, storedMarks } = editor.state;
  if (selection.$from.parent.type.spec.code) {
    editor.view.dispatch(tr.insertText(text).scrollIntoView());
    return;
  }
  const marks = storedMarks ?? (selection.empty ? selection.$from.marks() : []);
  const nodes = text
    .split("\n")
    .flatMap((line, index) => [
      ...(index ? [schema.nodes.hardBreak.create()] : []),
      ...(line ? [schema.text(line, marks)] : []),
    ]);
  editor.view.dispatch(
    tr.replaceSelection(new Slice(Fragment.fromArray(nodes), 0, 0)).scrollIntoView(),
  );
}

export function insertSlackEditorLink(
  editor: Editor,
  range: { from: number; to: number },
  href: string,
  label: string,
) {
  if (!isHttpUrl(href) || !label) return;
  const content: JSONContent = {
    type: "text",
    text: label,
    marks: [{ type: "link", attrs: { href } }],
  };
  editor.chain().focus().insertContentAt(range, content).run();
}

export function getSlackCaretTrigger(editor: Editor | null) {
  if (!editor?.state.selection.empty) return null;
  const { $from } = editor.state.selection;
  if ($from.parent.type.spec.code) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, "", (node) =>
    node.type.name === "hardBreak" ? "\n" : "\uFFFC",
  );
  const trigger = detectSuggestTrigger(before, before.length);
  if (trigger?.kind === "slash" && $from.start() !== 1) return null;
  return (
    trigger && {
      ...trigger,
      start: $from.start() + trigger.start,
      end: $from.start() + trigger.end,
    }
  );
}
