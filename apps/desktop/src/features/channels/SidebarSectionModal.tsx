import { useForm } from "@tanstack/react-form";
import { FolderPlus, Loader2, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useKeyListener } from "@/hooks/useKeyListener";
import { sectionNameSchema } from "@/lib/formSchemas";
import { KEYS } from "@/lib/keyboard";

interface SidebarSectionModalProps {
  mode: "create" | "rename";
  initialName?: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

/** Modal for creating or renaming a Slack custom sidebar section (TanStack Form + Zod). */
export function SidebarSectionModal({
  mode,
  initialName = "",
  onSubmit,
  onClose,
}: SidebarSectionModalProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const form = useForm({
    defaultValues: { name: initialName },
    validators: { onSubmit: sectionNameSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(value.name.trim());
        onClose();
      } catch (err) {
        setSubmitError(
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Could not save section",
        );
      }
    },
  });

  const modal = (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
        className="w-full max-w-sm overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--sl-text-primary)]">
            <FolderPlus className="h-4 w-4 text-[var(--sl-link)]" />
            {mode === "rename" ? "Rename section" : "Create a section"}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 p-4 text-xs">
          <form.Field name="name">
            {(field) => (
              <div>
                <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
                  Section name
                </label>
                <input
                  autoFocus
                  type="text"
                  maxLength={80}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="e.g. Priority, Projects, Ops"
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                {field.state.meta.errors[0] && (
                  <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                    {field.state.meta.errors[0].message}
                  </p>
                )}
              </div>
            )}
          </form.Field>
          {submitError && <p className="text-[11px] text-[var(--sl-danger-text)]">{submitError}</p>}
        </div>

        <form.Subscribe
          selector={(s) => [s.isSubmitting, s.values.name.trim().length > 0] as const}
        >
          {([isSubmitting, hasName]) => (
            <div className="flex justify-end gap-2 border-t border-[var(--sl-canvas-border)] px-4 py-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-md px-3 py-1.5 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!hasName || isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] disabled:opacity-45"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {mode === "rename" ? "Save" : "Create"}
              </button>
            </div>
          )}
        </form.Subscribe>
      </form>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
