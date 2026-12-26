import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, X } from "lucide-react";
import { z } from "zod";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { tauriApi } from "@/services/tauri";

const REMIND_PRESETS = [
  { id: "20m", label: "In 20 minutes", time: "in 20 minutes" },
  { id: "1h", label: "In 1 hour", time: "in 1 hour" },
  { id: "3h", label: "In 3 hours", time: "in 3 hours" },
  { id: "tomorrow", label: "Tomorrow at 9:00 AM", time: "tomorrow at 9am" },
  { id: "next_week", label: "Next week", time: "next Monday at 9am" },
] as const;

const customReminderSchema = z.object({
  text: z.string().trim().min(1, "Enter a reminder note.").max(300),
  time: z.string().trim().min(1, "Enter when to remind (e.g. in 45m, at 5pm).").max(80),
});

interface RemindMessageModalProps {
  workspaceId: string;
  initialText: string;
  onClose: () => void;
}

/** Modal to set a Slack reminder (presets or custom time) synced via `reminders.add`. */
export function RemindMessageModal({
  workspaceId,
  initialText,
  onClose,
}: RemindMessageModalProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  useDismissibleLayer(true, onClose, dialogRef);

  const addMutation = useMutation({
    mutationFn: ({ text, time }: { text: string; time: string }) =>
      tauriApi.addReminder(workspaceId, text, time),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["reminders", workspaceId] });
      onClose();
    },
    onError: (err) => {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not create reminder.";
      setErrorMsg(msg);
    },
  });

  const form = useForm({
    defaultValues: { text: initialText, time: "" },
    validators: { onSubmit: customReminderSchema },
    onSubmit: async ({ value }) => {
      setErrorMsg(null);
      await addMutation.mutateAsync({ text: value.text.trim(), time: value.time.trim() });
    },
  });

  const modal = (
    <div
      data-remind-modal="true"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-4"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-sm rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--sl-text-primary)]">
            <Clock className="h-4 w-4 text-[var(--sl-link)]" />
            Remind me about this
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs">
          <div className="space-y-1">
            {REMIND_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                data-remind-preset={p.id}
                disabled={addMutation.isPending}
                onClick={() => {
                  const text = form.getFieldValue("text").trim() || initialText || "Follow up";
                  addMutation.mutate({ text, time: p.time });
                }}
                className="flex w-full items-center justify-between rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-left text-[var(--sl-text-primary)] hover:border-[var(--sl-link)] disabled:opacity-50"
              >
                <span>{p.label}</span>
                <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">{p.time}</span>
              </button>
            ))}
          </div>

          <div className="h-px bg-[var(--sl-canvas-border)]" />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void form.handleSubmit();
            }}
            className="space-y-2.5"
          >
            <form.Field name="text">
              {(field) => (
                <div>
                  <label className="mb-1 block font-medium text-[var(--sl-text-secondary)]">
                    Reminder note
                  </label>
                  <input
                    type="text"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="What should Slack remind you about?"
                    className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                  />
                  {field.state.meta.errors[0] && (
                    <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                      {field.state.meta.errors[0].message}
                    </p>
                  )}
                </div>
              )}
            </form.Field>

            <form.Field name="time">
              {(field) => (
                <div>
                  <label className="mb-1 block font-medium text-[var(--sl-text-secondary)]">
                    Custom time
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="e.g. in 45 minutes, at 5pm"
                      className="min-w-0 flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={addMutation.isPending}
                      className="shrink-0 rounded-md bg-[var(--sl-send-bg)] px-3 py-1.5 font-semibold text-[var(--sl-send-text)] hover:opacity-90 disabled:opacity-40"
                    >
                      Set
                    </button>
                  </div>
                  {field.state.meta.errors[0] && (
                    <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                      {field.state.meta.errors[0].message}
                    </p>
                  )}
                </div>
              )}
            </form.Field>
          </form>

          {errorMsg && <p className="text-[11px] text-[var(--sl-danger-text)]">{errorMsg}</p>}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
