import { useRef, useState } from "react";
import { useForm } from "@tanstack/react-form";
import { BarChart3, Plus, Trash2, X } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import {
  formatQuickPoll,
  POLL_NUMBER_EMOJIS,
  quickPollSchema,
} from "./quickPoll";

interface QuickPollModalProps {
  onCreate: (formattedText: string) => Promise<boolean>;
  onClose: () => void;
}

/** Modal to create a native reaction-backed Quick Poll inside the active channel or thread. */
export function QuickPollModal({ onCreate, onClose }: QuickPollModalProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDismissibleLayer(true, onClose, dialogRef);

  const form = useForm({
    defaultValues: {
      question: "",
      options: ["", ""],
      allowMultiple: false,
    },
    validators: { onSubmit: quickPollSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      const formatted = formatQuickPoll(value.question, value.options, value.allowMultiple);
      const ok = await onCreate(formatted);
      if (ok) onClose();
      else setSubmitError("Failed to post poll.");
    },
  });

  return (
    <div
      data-quick-poll-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--sl-text-primary)]">
            <BarChart3 className="h-4 w-4 text-[var(--sl-link)]" />
            Create a Quick Poll
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void form.handleSubmit();
          }}
          className="space-y-3 p-4 text-xs"
        >
          <form.Field name="question">
            {(field) => {
              const err = field.state.meta.errors[0]?.message;
              return (
                <div>
                  <label className="mb-1 block font-medium text-[var(--sl-text-secondary)]">
                    Question
                  </label>
                  <input
                    type="text"
                    autoFocus
                    data-poll-question-input="true"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="e.g. Where should we have team lunch?"
                    className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                  />
                  {err && <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">{err}</p>}
                </div>
              );
            }}
          </form.Field>

          <form.Field name="options">
            {(field) => {
              const err = field.state.meta.errors[0]?.message;
              const opts = field.state.value;
              return (
                <div>
                  <label className="mb-1 block font-medium text-[var(--sl-text-secondary)]">
                    Options (2–{POLL_NUMBER_EMOJIS.length})
                  </label>
                  <div className="space-y-1.5">
                    {opts.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--sl-canvas-surface)] font-mono text-[10px] font-bold text-[var(--sl-text-muted)]">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          data-poll-option-input={idx}
                          value={opt}
                          onChange={(e) => {
                            const next = [...opts];
                            next[idx] = e.target.value;
                            field.handleChange(next);
                          }}
                          placeholder={`Option ${idx + 1}`}
                          className="min-w-0 flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                        />
                        {opts.length > 2 && (
                          <button
                            type="button"
                            title="Remove option"
                            onClick={() => field.handleChange(opts.filter((_, i) => i !== idx))}
                            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {opts.length < POLL_NUMBER_EMOJIS.length && (
                    <button
                      type="button"
                      data-poll-add-option="true"
                      onClick={() => field.handleChange([...opts, ""])}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--sl-link)] hover:underline"
                    >
                      <Plus className="h-3 w-3" />
                      Add option
                    </button>
                  )}
                  {err && <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">{err}</p>}
                </div>
              );
            }}
          </form.Field>

          <form.Field name="allowMultiple">
            {(field) => (
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--sl-text-secondary)]">
                <input
                  type="checkbox"
                  checked={field.state.value}
                  onChange={(e) => field.handleChange(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[var(--sl-canvas-border)] accent-[var(--sl-link)]"
                />
                Allow people to vote for multiple options
              </label>
            )}
          </form.Field>

          {submitError && (
            <p className="text-[11px] text-[var(--sl-danger-text)]">{submitError}</p>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-[var(--sl-text-muted)]">
              Votes sync via Slack emoji reactions
            </span>
            <form.Subscribe selector={(s) => [s.isSubmitting]}>
              {([isSubmitting]) => (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-poll-submit="true"
                    disabled={isSubmitting}
                    className="rounded-md bg-[var(--sl-send-bg)] px-3 py-1.5 font-medium text-[var(--sl-send-text)] hover:opacity-90 disabled:opacity-40"
                  >
                    {isSubmitting ? "Posting…" : "Post poll"}
                  </button>
                </div>
              )}
            </form.Subscribe>
          </div>
        </form>
      </div>
    </div>
  );
}
