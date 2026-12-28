import { type Editor, type JSONContent, useEditor, useEditorState } from "@tiptap/react";
import { useRef, useState } from "react";
import { type KeyBinding, matchesKeyBinding } from "@/lib/keyboard";
import {
  getSlackCaretTrigger,
  insertSlackEditorLink,
  isHttpUrl,
  pasteSlackEditorText,
} from "@/lib/richEditorCommands";
import { slackMessageExtensions } from "@/lib/richEditorExtensions";
import { slackDocToMrkdwn, slackMrkdwnToDoc } from "@/lib/slackRichText";
import { slackToken } from "@/lib/slackRichTextInline";
import type { SuggestItem } from "./ComposerSuggestPopover";
import type { FormatAction } from "./ComposerToolbar";

interface EditorOptions {
  initialDraft: string;
  placeholder: string;
  customEmojis?: Record<string, string> | null;
  onChange: (draft: string) => void;
  onFilePasted?: (file: File) => void;
  autofocus?: boolean;
}

export function useSlackMessageEditor({
  initialDraft,
  placeholder,
  customEmojis,
  onChange,
  onFilePasted,
  autofocus,
}: EditorOptions) {
  const editorRef = useRef<HTMLDivElement>(null);
  const keyBindingsRef = useRef<readonly KeyBinding[]>([]);
  const [extensions] = useState(() => slackMessageExtensions(placeholder));
  // Activity can tear down TipTap's view while retaining the React composer.
  const contentRef = useRef<JSONContent | null>(null);
  if (!contentRef.current) contentRef.current = slackMrkdwnToDoc(initialDraft, customEmojis);
  const [linkDialog, setLinkDialog] = useState<{
    initialText: string;
    from: number;
    to: number;
  } | null>(null);

  const tiptap: Editor | null = useEditor({
    extensions,
    content: contentRef.current,
    autofocus: autofocus ? "end" : false,
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": placeholder },
      handleDOMEvents: {
        // Let the scoped shared listener handle these before ProseMirror's keymaps.
        keydown: (view, event) => {
          if (view.composing || event.isComposing || event.keyCode === 229) {
            event.stopPropagation();
            return true;
          }
          return keyBindingsRef.current.some((binding) => matchesKeyBinding(event, binding));
        },
      },
      handlePaste: (view, event) => {
        const data = event.clipboardData;
        if (!data) return false;
        const file = data.files[0];
        if (file) {
          onFilePasted?.(file);
          return true;
        }
        const text = data.getData("text/plain");
        if (!text || !tiptap) return true;
        const { from, to } = view.state.selection;
        const label = view.state.doc.textBetween(from, to, "\n");
        if (label.trim() && isHttpUrl(text) && !view.state.selection.$from.parent.type.spec.code) {
          tiptap.chain().setLink({ href: text.trim() }).setTextSelection(to).run();
        } else {
          pasteSlackEditorText(tiptap, text);
        }
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      const doc = editor.getJSON();
      contentRef.current = doc;
      onChange(slackDocToMrkdwn(doc));
    },
  });

  const caretMatch = useEditorState({
    editor: tiptap,
    selector: ({ editor }) => getSlackCaretTrigger(editor),
  });

  const handleFormat = (action: FormatAction) => {
    if (!tiptap) return;
    const chain = tiptap.chain().focus();
    switch (action) {
      case "bold":
        chain.toggleBold().run();
        break;
      case "italic":
        chain.toggleItalic().run();
        break;
      case "strike":
        chain.toggleStrike().run();
        break;
      case "code":
        chain.toggleCode().run();
        break;
      case "bullet":
        chain.toggleBulletList().run();
        break;
      case "ordered":
        chain.toggleOrderedList().run();
        break;
      case "quote":
        chain.toggleBlockquote().run();
        break;
      case "codeblock":
        chain.toggleCodeBlock().run();
        break;
      case "link": {
        const { from, to } = tiptap.state.selection;
        setLinkDialog({ initialText: tiptap.state.doc.textBetween(from, to, " "), from, to });
        break;
      }
    }
  };

  const insertSnippet = (snippet: string) => {
    if (!tiptap) return;
    const token = slackToken(snippet.trim(), customEmojis);
    tiptap.commands.focus();
    if (token && !tiptap.state.selection.$from.parent.type.spec.code) {
      tiptap.commands.insertContent([token, { type: "text", text: " " }]);
    } else {
      pasteSlackEditorText(tiptap, snippet);
    }
  };

  const handleSelectSuggestion = (item: SuggestItem | undefined) => {
    if (!tiptap || !item) return;
    const trigger = getSlackCaretTrigger(tiptap);
    if (!trigger) return;
    const value = item.replacement.trim();
    let token: JSONContent | null = slackToken(value, customEmojis);
    if (trigger.kind === "slash") {
      const command = value.split(/\s+/)[0];
      token = { type: "slackToken", attrs: { token: command, label: command, variant: "slash" } };
    }
    const text = { type: "text", text: item.emoji ? `${item.emoji} ` : item.replacement };
    const content = item.emoji || !token ? [text] : [token, { type: "text", text: " " }];
    tiptap.chain().focus().insertContentAt({ from: trigger.start, to: trigger.end }, content).run();
  };

  return {
    tiptap,
    editorRef,
    keyBindingsRef,
    replaceDraft: (draft: string) => {
      const doc = slackMrkdwnToDoc(draft, customEmojis);
      contentRef.current = doc;
      tiptap?.commands.setContent(doc, { emitUpdate: false });
    },
    insertNewline: () => {
      if (!tiptap) return;
      if (tiptap.state.selection.$from.parent.type.spec.code) pasteSlackEditorText(tiptap, "\n");
      else tiptap.commands.setHardBreak();
    },
    caretMatch,
    linkDialog,
    closeLinkDialog: () => setLinkDialog(null),
    insertLink: (href: string, label: string) => {
      if (tiptap && linkDialog) insertSlackEditorLink(tiptap, linkDialog, href, label);
    },
    insertSnippet,
    handleFormat,
    handleSelectSuggestion,
  };
}
