import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { RemindMessageModal } from "@/features/messages/RemindMessageModal";
import { tauriApi } from "@/services/tauri";
import type { ReminderItem } from "@/types";

interface RemindersTabProps {
  workspaceId: string;
}

function formatReminderTime(unixSecs: number): string {
  if (!unixSecs) return "Scheduled";
  return new Date(unixSecs * 1000).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function RemindersTab({ workspaceId }: RemindersTabProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const queryClient = useQueryClient();

  const remindersQuery = useQuery({
    queryKey: ["reminders", workspaceId],
    queryFn: () => tauriApi.listReminders(workspaceId),
    staleTime: 60_000,
    retry: false,
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => tauriApi.completeReminder(workspaceId, id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["reminders", workspaceId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tauriApi.deleteReminder(workspaceId, id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["reminders", workspaceId] }),
  });

  const snoozeMutation = useMutation({
    mutationFn: (r: ReminderItem) =>
      tauriApi.snoozeReminder(workspaceId, r.id, r.text, "in 1 hour"),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["reminders", workspaceId] }),
  });

  const items = remindersQuery.data ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--sl-text-muted)]">
          Synced with Slack <code className="font-mono">reminders.list</code> &amp;{" "}
          <code className="font-mono">/remind</code>
        </span>
        <button
          type="button"
          data-reminders-new-btn="true"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-send-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-send-text)] hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          New reminder
        </button>
      </div>

      {remindersQuery.isLoading ? (
        <div className="flex items-center gap-2 py-12 text-xs text-[var(--sl-text-muted)]">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          Loading reminders...
        </div>
      ) : items.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--sl-text-muted)]">
          No reminders yet. Right-click any message → &ldquo;Remind me about this&rdquo; or use{" "}
          <code className="font-mono">/remind</code>.
        </div>
      ) : (
        items.map((r) => {
          const completed = Boolean(r.completeTs);
          return (
            <div
              key={r.id}
              data-reminder-item={r.id}
              data-reminder-completed={completed ? "true" : "false"}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div
                  className={`text-sm font-medium ${
                    completed
                      ? "line-through text-[var(--sl-text-muted)]"
                      : "text-[var(--sl-text-primary)]"
                  }`}
                >
                  {r.text}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--sl-text-muted)]">
                  <Clock className="h-3 w-3" />
                  <span>{formatReminderTime(r.time)}</span>
                  {r.recurring && (
                    <span className="rounded bg-[var(--sl-badge-bg)] px-1.5">Recurring</span>
                  )}
                  {completed && <span className="text-[var(--sl-presence-online)]">Completed</span>}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {!completed && (
                  <>
                    <button
                      type="button"
                      data-reminder-complete="true"
                      title="Mark complete"
                      onClick={() => completeMutation.mutate(r.id)}
                      className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-presence-online)]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-reminder-snooze="true"
                      title="Snooze 1 hour"
                      onClick={() => snoozeMutation.mutate(r)}
                      className="rounded border border-[var(--sl-canvas-border)] px-2 py-0.5 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
                    >
                      +1h
                    </button>
                  </>
                )}
                <button
                  type="button"
                  title="Delete reminder"
                  onClick={() => deleteMutation.mutate(r.id)}
                  className="rounded p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })
      )}

      {createOpen && (
        <RemindMessageModal
          workspaceId={workspaceId}
          initialText=""
          onClose={() => setCreateOpen(false)}
        />
      )}
    </div>
  );
}
