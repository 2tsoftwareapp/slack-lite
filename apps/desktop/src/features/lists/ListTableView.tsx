import { Calendar, Trash2, User } from "lucide-react";
import { cn } from "@/components/ui";
import type { SlackListItem, SlackListPriority, SlackListStatus } from "@/types";
import { LIST_PRIORITIES, LIST_STATUSES, nextListPriority, nextListStatus } from "./listsStore";

interface ListTableViewProps {
  items: SlackListItem[];
  onUpdate: (item: SlackListItem) => void;
  onDelete: (itemId: string) => void;
}

export function statusPillTone(status: SlackListStatus): string {
  if (status === "done")
    return "text-[var(--sl-presence-online)] border-[var(--sl-presence-online)]/40";
  if (status === "in_progress") return "text-[var(--sl-link)] border-[var(--sl-link)]/40";
  if (status === "blocked") return "text-[var(--sl-danger-text)] border-[var(--sl-danger-border)]";
  return "text-[var(--sl-text-secondary)] border-[var(--sl-badge-border)]";
}

export function priorityPillTone(priority: SlackListPriority): string {
  if (priority === "urgent") return "text-[var(--sl-danger-text)] border-[var(--sl-danger-border)]";
  if (priority === "high")
    return "text-[var(--sl-presence-warn)] border-[var(--sl-presence-warn)]/40";
  return "text-[var(--sl-text-muted)] border-[var(--sl-badge-border)]";
}

/** Real Slack Lists structured Table View with inline checkbox, status/priority cycling, and delete. */
export function ListTableView({ items, onUpdate, onDelete }: ListTableViewProps) {
  if (items.length === 0) {
    return (
      <div
        data-list-table-empty="true"
        className="rounded-lg border border-dashed border-[var(--sl-canvas-border)] py-12 text-center text-xs text-[var(--sl-text-muted)]"
      >
        No list items match the current filter. Add your first task above.
      </div>
    );
  }

  return (
    <div
      data-list-table="true"
      className="overflow-x-auto rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]"
    >
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-[11px] font-semibold text-[var(--sl-text-muted)]">
          <tr>
            <th className="w-9 px-3 py-2" />
            <th className="px-3 py-2">Task</th>
            <th className="w-32 px-3 py-2">Status</th>
            <th className="w-28 px-3 py-2">Priority</th>
            <th className="w-32 px-3 py-2">Assignee</th>
            <th className="w-32 px-3 py-2">Due</th>
            <th className="w-10 px-2 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--sl-canvas-border)]">
          {items.map((item) => {
            const statusLabel =
              LIST_STATUSES.find((s) => s.id === item.status)?.label ?? item.status;
            const priorityLabel =
              LIST_PRIORITIES.find((p) => p.id === item.priority)?.label ?? item.priority;
            return (
              <tr
                key={item.id}
                data-list-row-id={item.id}
                className="group hover:bg-[var(--sl-canvas-hover)]/50"
              >
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    data-list-row-check={item.id}
                    checked={item.completed}
                    onChange={() => {
                      const nextDone = !item.completed;
                      onUpdate({
                        ...item,
                        completed: nextDone,
                        status: nextDone ? "done" : "todo",
                      });
                    }}
                    className="h-4 w-4 cursor-pointer rounded accent-[var(--sl-accent)]"
                  />
                </td>
                <td className="px-3 py-2 font-medium text-[var(--sl-text-primary)]">
                  <span
                    className={
                      item.completed ? "text-[var(--sl-text-muted)] line-through" : undefined
                    }
                  >
                    {item.title}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    data-list-row-status={item.id}
                    title="Click to cycle status"
                    onClick={() => {
                      const next = nextListStatus(item.status);
                      onUpdate({ ...item, status: next, completed: next === "done" });
                    }}
                    className={cn(
                      "rounded-full border bg-[var(--sl-badge-bg)] px-2 py-0.5 text-[11px] font-medium",
                      statusPillTone(item.status),
                    )}
                  >
                    {statusLabel}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    data-list-row-priority={item.id}
                    title="Click to cycle priority"
                    onClick={() => onUpdate({ ...item, priority: nextListPriority(item.priority) })}
                    className={cn(
                      "rounded border bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10.5px] font-medium",
                      priorityPillTone(item.priority),
                    )}
                  >
                    {priorityLabel}
                  </button>
                </td>
                <td className="px-3 py-2 text-[var(--sl-text-secondary)]">
                  {item.assignee ? (
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3 w-3 text-[var(--sl-text-muted)]" />
                      {item.assignee}
                    </span>
                  ) : (
                    <span className="text-[var(--sl-text-muted)]">—</span>
                  )}
                </td>
                <td className="px-3 py-2 text-[var(--sl-text-secondary)]">
                  {item.dueDate ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-[var(--sl-text-muted)]" />
                      {item.dueDate}
                    </span>
                  ) : (
                    <span className="text-[var(--sl-text-muted)]">—</span>
                  )}
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    title="Delete item"
                    data-list-row-delete={item.id}
                    onClick={() => onDelete(item.id)}
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-60 hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)] group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
