import { useForm } from "@tanstack/react-form";
import type { WorkflowShortcut } from "@/types";
import { workflowShortcutSchema } from "./workflowsStore";

interface WorkflowAddFormProps {
  channelId: string;
  onAdd: (wf: WorkflowShortcut) => void;
  onCancel: () => void;
}

/** TanStack Form + Zod inline form for pinning a custom Slack Workflow shortcut URL. */
export function WorkflowAddForm({ channelId, onAdd, onCancel }: WorkflowAddFormProps) {
  const form = useForm({
    defaultValues: { title: "", triggerUrl: "", description: "" },
    validators: { onSubmit: workflowShortcutSchema },
    onSubmit: ({ value }) => {
      onAdd({
        id: `local_wf_${Date.now()}`,
        title: value.title.trim(),
        description: value.description.trim() || null,
        channelId,
        triggerUrl: value.triggerUrl.trim(),
        appName: "Custom Workflow",
        isFeatured: false,
      });
      form.reset();
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3"
    >
      <form.Field name="title">
        {(f) => (
          <input
            data-workflow-title-input="true"
            value={f.state.value}
            onChange={(e) => f.handleChange(e.target.value)}
            placeholder="Workflow name (e.g. Deploy Release)"
            className="w-full rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)]"
          />
        )}
      </form.Field>
      <form.Field name="triggerUrl">
        {(f) => (
          <input
            data-workflow-url-input="true"
            value={f.state.value}
            onChange={(e) => f.handleChange(e.target.value)}
            placeholder="https://workspace.slack.com/shortcuts/…"
            className="w-full rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)]"
          />
        )}
      </form.Field>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-workflow-save-btn="true"
          className="rounded bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)]"
        >
          Save shortcut
        </button>
      </div>
    </form>
  );
}
