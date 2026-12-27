import { ArrowRight, Calendar, Trash2, User } from "lucide-react";
import { cn } from "@/components/ui";
import type { SlackListItem } from "@/types";
import { priorityPillTone } from "./ListTableView";
import { groupItemsByStatus, LIST_PRIORITIES, LIST_STATUSES, nextListStatus } from "./listsStore";

interface ListBoardViewProps {
  items: SlackListItem[];
  onUpdate: (item: SlackListItem) => void;
  onDelete: (itemId: string) => void;
}

/** Real Slack Lists Kanban Board View grouped into To Do / In Progress / Blocked / Done columns. */
export function ListBoardView({ items, onUpdate, onDelete }: ListBoardViewProps) {
  const grouped = groupItemsByStatus(items);

  return (
    <div data-list-board="true" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {LIST_STATUSES.map((col) => {
        const colItems = grouped[col.id];
        return (
          <div
            key={col.id}
            data-list-board-col={col.id}
            className="flex flex-col rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2.5"
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[var(--sl-text-primary)]">
                {col.label}
              </span>
              <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--sl-text-muted)]">
                {colItems.length}
              </span>
            </div>

            <div className="space-y-2">
              {colItems.length === 0 ? (
                <div className="rounded-md border border-dashed border-[var(--sl-canvas-border)] py-6 text-center text-[11px] text-[var(--sl-text-muted)]">
                  Empty
                </div>
              ) : (
                colItems.map((item) => {
                  const priorityLabel =
                    LIST_PRIORITIES.find((p) => p.id === item.priority)?.label ?? item.priority;
                  const nextStatus = nextListStatus(item.status);
                  const nextLabel =
                    LIST_STATUSES.find((s) => s.id === nextStatus)?.label ?? nextStatus;
                  return (
                    <div
                      key={item.id}
                      data-list-card-id={item.id}
                      className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2.5 shadow-xs"
                    >
                      <p
                        className={cn(
                          "text-xs font-medium text-[var(--sl-text-primary)]",
                          item.completed && "text-[var(--sl-text-muted)] line-through",
                        )}
                      >
                        {item.title}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span
                          className={cn(
                            "rounded border bg-[var(--sl-badge-bg)] px-1.5 py-0.5 font-medium",
                            priorityPillTone(item.priority),
                          )}
                        >
                          {priorityLabel}
                        </span>
                        {item.assignee && (
                          <span className="inline-flex items-center gap-1 text-[var(--sl-text-secondary)]">
                            <User className="h-3 w-3 text-[var(--sl-text-muted)]" />
                            {item.assignee}
                          </span>
                        )}
                        {item.dueDate && (
                          <span className="inline-flex items-center gap-1 text-[var(--sl-text-muted)]">
                            <Calendar className="h-3 w-3" />
                            {item.dueDate}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--sl-canvas-border)] pt-2">
                        <button
                          type="button"
                          data-list-card-advance={item.id}
                          onClick={() =>
                            onUpdate({
                              ...item,
                              status: nextStatus,
                              completed: nextStatus === "done",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
                        >
                          Move to {nextLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Delete item"
                          onClick={() => onDelete(item.id)}
                          className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
