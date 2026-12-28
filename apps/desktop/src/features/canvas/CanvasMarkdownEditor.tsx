import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  CheckSquare,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Undo2,
} from "lucide-react";
import { cn } from "@/components/ui";

interface CanvasMarkdownEditorProps {
  value: string;
  onChange: (nextMarkdown: string) => void;
}

/** Real Slack Canvas-style WYSIWYG block editor powered by TipTap v3 + @tiptap/markdown. */
export default function CanvasMarkdownEditor({ value, onChange }: CanvasMarkdownEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: { openOnClick: false, autolink: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder: "Start writing notes, headings, checklists, or tables…",
      }),
      Markdown,
    ],
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: {
        "data-canvas-markdown-input": "true",
        class: "sl-canvas-prosemirror min-h-[380px] pb-16 outline-none",
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (!ed.isDestroyed) {
        onChange(ed.getMarkdown());
      }
    },
  });

  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      headings: [1, 2, 3].map((level) => current?.isActive("heading", { level }) ?? false),
      formats: [
        "bold",
        "italic",
        "strike",
        "code",
        "link",
        "bulletList",
        "orderedList",
        "taskList",
        "blockquote",
        "codeBlock",
        "table",
      ].filter((type) => current?.isActive(type)),
    }),
  });
  if (!editor || editor.isDestroyed || !active) return null;

  const setLink = () => {
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "";
    const url = window.prompt("Link URL", prev || "https://");
    if (url === null) return;
    if (!url.trim()) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const btn = (active: boolean, label: string, onClick: () => void, icon: React.ReactNode) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "rounded-md p-1.5 transition-colors",
        active
          ? "bg-[var(--sl-accent)]/20 text-[var(--sl-link)]"
          : "text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]",
      )}
    >
      {icon}
    </button>
  );

  return (
    <div className="relative flex flex-col">
      <EditorContent editor={editor} />

      <div className="sticky bottom-4 z-10 mx-auto mt-4 flex flex-wrap items-center gap-0.5 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-2 py-1.5 shadow-lg">
        {btn(
          active.headings[0],
          "Heading 1",
          () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
          <Heading1 className="h-4 w-4" />,
        )}
        {btn(
          active.headings[1],
          "Heading 2",
          () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
          <Heading2 className="h-4 w-4" />,
        )}
        {btn(
          active.headings[2],
          "Heading 3",
          () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
          <Heading3 className="h-4 w-4" />,
        )}
        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />
        {btn(
          active.formats.includes("bold"),
          "Bold",
          () => editor.chain().focus().toggleBold().run(),
          <Bold className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("italic"),
          "Italic",
          () => editor.chain().focus().toggleItalic().run(),
          <Italic className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("strike"),
          "Strikethrough",
          () => editor.chain().focus().toggleStrike().run(),
          <Strikethrough className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("code"),
          "Inline code",
          () => editor.chain().focus().toggleCode().run(),
          <Code className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("link"),
          "Insert link",
          setLink,
          <Link2 className="h-4 w-4" />,
        )}
        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />
        {btn(
          active.formats.includes("bulletList"),
          "Bulleted list",
          () => editor.chain().focus().toggleBulletList().run(),
          <List className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("orderedList"),
          "Numbered list",
          () => editor.chain().focus().toggleOrderedList().run(),
          <ListOrdered className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("taskList"),
          "Checklist",
          () => editor.chain().focus().toggleTaskList().run(),
          <CheckSquare className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("blockquote"),
          "Quote",
          () => editor.chain().focus().toggleBlockquote().run(),
          <Quote className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("codeBlock"),
          "Code block",
          () => editor.chain().focus().toggleCodeBlock().run(),
          <FileCode2 className="h-4 w-4" />,
        )}
        {btn(
          active.formats.includes("table"),
          "Insert table",
          () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
          <Table2 className="h-4 w-4" />,
        )}
        {btn(
          false,
          "Divider",
          () => editor.chain().focus().setHorizontalRule().run(),
          <Minus className="h-4 w-4" />,
        )}
        <span className="mx-1 h-4 w-px bg-[var(--sl-canvas-border)]" />
        {btn(
          false,
          "Undo",
          () => editor.chain().focus().undo().run(),
          <Undo2 className="h-4 w-4" />,
        )}
        {btn(
          false,
          "Redo",
          () => editor.chain().focus().redo().run(),
          <Redo2 className="h-4 w-4" />,
        )}
      </div>
    </div>
  );
}
