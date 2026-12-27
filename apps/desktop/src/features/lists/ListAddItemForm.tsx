import { useForm } from "@tanstack/react-form";
import { Plus } from "lucide-react";
import { cn } from "@/components/ui";
import type { SlackListPriority, SlackListStatus } from "@/types";
import { LIST_PRIORITIES, LIST_STATUSES, listItemFormSchema } from "./listsStore";

interface ListAddItemFormProps {
  onAdd: (payload: {
    title: string;
    status: SlackListStatus;
    priority: SlackListPriority;
    assignee: string | null;
    dueDate: string | null;
  }) => void;
}

/** TanStack Form + Zod quick-add bar for Slack Lists (uses custom pill selectors, zero native <select>). */
export function ListAddItemForm({ onAdd }: ListAddItemFormProps) {
  const form = useForm({
    defaultValues: {
      title: "",
      status: "todo" as SlackListStatus,
      priority: "medium" as SlackListPriority,
      assignee: "",
      dueDate: "",
    },
    validators: { onSubmit: listItemFormSchema },
    onSubmit: ({ value }) => {
      onAdd({
        title: value.title.trim(),
        status: value.status,
        priority: value.priority,
        assignee: value.assignee.trim() || null,
        dueDate: value.dueDate.trim() || null,
      });
      form.reset();
    },
  });

  return (
    <form
      data-list-add-form="true"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2.5"
    >
      <form.Field name="title">
        {(field) => (
          <input
            data-list-title-input="true"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            placeholder="Add a task to this list…"
            className="min-w-[200px] flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        )}
      </form.Field>

      <form.Field name="assignee">
        {(field) => (
          <input
            data-list-assignee-input="true"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            placeholder="Assignee"
            className="w-28 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        )}
      </form.Field>

      <form.Field name="dueDate">
        {(field) => (
          <input
            type="date"
            data-list-due-input="true"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1.5 text-xs text-[var(--sl-text-secondary)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        )}
      </form.Field>

      <form.Field name="status">
        {(field) => (
          <div className="flex items-center gap-0.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5">
            {LIST_STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                data-list-status-pick={s.id}
                onClick={() => field.handleChange(s.id)}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors",
                  field.state.value === s.id
                    ? "bg-[var(--sl-accent)] text-[var(--sl-accent-fg)]"
                    : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </form.Field>

      <form.Field name="priority">
        {(field) => (
          <div className="flex items-center gap-0.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5">
            {LIST_PRIORITIES.map((p) => (
              <button
                key={p.id}
                type="button"
                data-list-priority-pick={p.id}
                onClick={() => field.handleChange(p.id)}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors",
                  field.state.value === p.id
                    ? "bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)] ring-1 ring-[var(--sl-link)]"
                    : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </form.Field>

      <button
        type="submit"
        data-list-add-submit="true"
        className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
      >
        <Plus className="h-3.5 w-3.5" />
        Add item
      </button>
    </form>
  );
}
