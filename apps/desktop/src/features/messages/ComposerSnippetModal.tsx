import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { FileCode2, Loader2, X } from "lucide-react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";

interface ComposerSnippetModalProps {
  onCreate: (fileName: string, content: string, comment?: string) => Promise<void>;
  onClose: () => void;
}

const EXTENSIONS = [
  { label: "Plain text (.txt)", ext: "txt" },
  { label: "Markdown (.md)", ext: "md" },
  { label: "JSON (.json)", ext: "json" },
  { label: "TypeScript (.ts)", ext: "ts" },
  { label: "JavaScript (.js)", ext: "js" },
  { label: "Python (.py)", ext: "py" },
  { label: "Rust (.rs)", ext: "rs" },
  { label: "SQL (.sql)", ext: "sql" },
  { label: "Shell (.sh)", ext: "sh" },
  { label: "CSV (.csv)", ext: "csv" },
];

export function ComposerSnippetModal({ onCreate, onClose }: ComposerSnippetModalProps) {
  const [title, setTitle] = useState("");
  const [ext, setExt] = useState("txt");
  const [content, setContent] = useState("");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim() || saving) return;
    setSaving(true);
    try {
      const base = (title.trim() || "snippet").replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileName = base.includes(".") ? base : `${base}.${ext}`;
      await onCreate(fileName, content, comment.trim() || undefined);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--sl-text-primary)]">
            <FileCode2 className="h-4 w-4 text-[var(--sl-link)]" />
            Create a text snippet
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional, e.g. debug-log)"
              className="flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
            <select
              value={ext}
              onChange={(e) => setExt(e.target.value)}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            >
              {EXTENSIONS.map((opt) => (
                <option key={opt.ext} value={opt.ext}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            autoFocus
            rows={10}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste or type your text / code snippet..."
            className="w-full resize-y rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3 font-mono text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />

          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add a comment (optional)"
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--sl-canvas-border)] px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!content.trim() || saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create Snippet
          </button>
        </div>
      </form>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
