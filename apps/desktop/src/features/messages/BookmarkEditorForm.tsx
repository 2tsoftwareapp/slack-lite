import { useForm } from "@tanstack/react-form";
import { Loader2 } from "lucide-react";
import { bookmarkSchema } from "@/lib/formSchemas";

export interface BookmarkFormValues {
  title: string;
  link: string;
  emoji: string;
}

interface BookmarkEditorFormProps {
  mode: "add" | "edit";
  initialValues: BookmarkFormValues;
  onCancel: () => void;
  onSubmit: (values: BookmarkFormValues) => Promise<void>;
}

/** Inline TanStack Form + Zod editor for creating or updating a channel bookmark. */
export function BookmarkEditorForm({
  mode,
  initialValues,
  onCancel,
  onSubmit,
}: BookmarkEditorFormProps) {
  const form = useForm({
    defaultValues: initialValues,
    validators: { onSubmit: bookmarkSchema },
    onSubmit: async ({ value }) => {
      await onSubmit({
        title: value.title.trim(),
        link: value.link.trim(),
        emoji: value.emoji.trim(),
      });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-2.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3.5"
    >
      <p className="text-xs font-semibold text-[var(--sl-text-primary)]">
        {mode === "edit" ? "Edit bookmark" : "Add a bookmark"}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <form.Field name="title">
          {(field) => (
            <div>
              <input
                autoFocus
                type="text"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="Title (e.g. Deploy Runbook)"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
              {field.state.meta.errors[0] && (
                <p className="mt-0.5 text-[11px] text-[var(--sl-danger-text)]">
                  {field.state.meta.errors[0].message}
                </p>
              )}
            </div>
          )}
        </form.Field>
        <form.Field name="link">
          {(field) => (
            <div>
              <input
                type="text"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="https://example.com/..."
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
              {field.state.meta.errors[0] && (
                <p className="mt-0.5 text-[11px] text-[var(--sl-danger-text)]">
                  {field.state.meta.errors[0].message}
                </p>
              )}
            </div>
          )}
        </form.Field>
      </div>
      <div className="flex items-center justify-between gap-2">
        <form.Field name="emoji">
          {(field) => (
            <input
              type="text"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="Optional emoji (e.g. :book:)"
              className="w-48 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          )}
        </form.Field>
        <form.Subscribe selector={(s) => s.isSubmitting}>
          {(isSubmitting) => (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onCancel}
                className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1 rounded bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="h-3 w-3 animate-spin" />}
                {mode === "edit" ? "Save changes" : "Add"}
              </button>
            </div>
          )}
        </form.Subscribe>
      </div>
    </form>
  );
}
