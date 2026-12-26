import { useForm } from "@tanstack/react-form";
import { Loader2 } from "lucide-react";
import { scheduledEditSchema } from "@/lib/formSchemas";

interface RescheduleMessageFormProps {
  initialText: string;
  initialPostAtIso: string;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (text: string, postAtIso: string) => Promise<void>;
}

/** Inline TanStack Form + Zod editor for rescheduling a queued Slack message. */
export function RescheduleMessageForm({
  initialText,
  initialPostAtIso,
  busy,
  onCancel,
  onSubmit,
}: RescheduleMessageFormProps) {
  const form = useForm({
    defaultValues: { text: initialText, postAtIso: initialPostAtIso },
    validators: { onSubmit: scheduledEditSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(value.text.trim(), value.postAtIso);
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-2.5"
    >
      <form.Field name="text">
        {(field) => (
          <textarea
            rows={3}
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        )}
      </form.Field>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form.Field name="postAtIso">
          {(field) => (
            <input
              type="datetime-local"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          )}
        </form.Field>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1 rounded bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] disabled:opacity-50"
          >
            {busy && <Loader2 className="h-3 w-3 animate-spin" />}
            Reschedule
          </button>
        </div>
      </div>
    </form>
  );
}
