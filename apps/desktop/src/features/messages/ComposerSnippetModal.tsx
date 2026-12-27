import { useForm } from "@tanstack/react-form";
import { FileCode2, Loader2, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useKeyListener } from "@/hooks/useKeyListener";
import { snippetSchema } from "@/lib/formSchemas";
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

/** Text snippet upload dialog powered by TanStack Form + Zod. */
export function ComposerSnippetModal({ onCreate, onClose }: ComposerSnippetModalProps) {
  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const form = useForm({
    defaultValues: { title: "", ext: "txt", content: "", comment: "" },
    validators: { onSubmit: snippetSchema },
    onSubmit: async ({ value }) => {
      const base = (value.title.trim() || "snippet").replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileName = base.includes(".") ? base : `${base}.${value.ext}`;
      await onCreate(fileName, value.content, value.comment.trim() || undefined);
      onClose();
    },
  });

  const modal = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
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
            <form.Field name="title">
              {(field) => (
                <input
                  type="text"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="Title (optional, e.g. debug-log)"
                  className="flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                />
              )}
            </form.Field>
            <form.Field name="ext">
              {(field) => (
                <select
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                >
                  {EXTENSIONS.map((opt) => (
                    <option key={opt.ext} value={opt.ext}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </form.Field>
          </div>

          <form.Field name="content">
            {(field) => (
              <div>
                <textarea
                  autoFocus
                  rows={10}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="Paste or type your text / code snippet..."
                  className="w-full resize-y rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3 font-mono text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                {field.state.meta.errors[0] && (
                  <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                    {field.state.meta.errors[0].message}
                  </p>
                )}
              </div>
            )}
          </form.Field>

          <form.Field name="comment">
            {(field) => (
              <input
                type="text"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="Add a comment (optional)"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
            )}
          </form.Field>
        </div>

        <form.Subscribe
          selector={(s) => [s.isSubmitting, s.values.content.trim().length > 0] as const}
        >
          {([isSubmitting, hasContent]) => (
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
                disabled={!hasContent || isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Snippet
              </button>
            </div>
          )}
        </form.Subscribe>
      </form>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
