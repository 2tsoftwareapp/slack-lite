import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Loader2, Pencil, RefreshCw, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { Conversation, ScheduledMessageItem } from "@/types";
import { RescheduleMessageForm } from "./RescheduleMessageForm";

interface ScheduledMessagesTabProps {
  workspaceId: string;
  items: ScheduledMessageItem[];
  loading: boolean;
  channelsById: Map<string, Conversation>;
  onRefresh: () => void;
}

function toLocalDatetimeValue(unixSecs: number): string {
  const d = new Date(unixSecs * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatScheduledTime(unixSecs: number): string {
  return new Date(unixSecs * 1000).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

/** Manages Slack scheduled messages: view, edit/reschedule, send now, or cancel. */
export function ScheduledMessagesTab({
  workspaceId,
  items,
  loading,
  channelsById,
  onRefresh,
}: ScheduledMessagesTabProps) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ScheduledMessageItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actionMutation = useMutation({
    mutationFn: async ({
      item,
      action,
    }: {
      item: ScheduledMessageItem;
      action: "send" | "cancel";
    }) => {
      if (action === "send") {
        await tauriApi.sendScheduledNow(workspaceId, item.channelId, item.id, item.text);
      } else {
        await tauriApi.deleteScheduledMessage(workspaceId, item.channelId, item.id);
      }
      return item.id;
    },
    onSuccess: (removedId) => {
      setError(null);
      qc.setQueryData<ScheduledMessageItem[]>(queryKeys.scheduledMessages(workspaceId), (prev) =>
        (prev ?? []).filter((i) => i.id !== removedId),
      );
      void qc.invalidateQueries({ queryKey: queryKeys.sentMessages(workspaceId) });
    },
    onError: (err, vars) =>
      setError(
        errMsg(err, vars.action === "send" ? "Could not send now" : "Could not cancel message"),
      ),
  });

  const rescheduleMutation = useMutation({
    mutationFn: async ({
      target,
      text,
      postAt,
    }: {
      target: ScheduledMessageItem;
      text: string;
      postAt: number;
    }) => tauriApi.rescheduleMessage(workspaceId, target.channelId, target.id, text, postAt),
    onSuccess: (updated, vars) => {
      setError(null);
      setEditing(null);
      qc.setQueryData<ScheduledMessageItem[]>(queryKeys.scheduledMessages(workspaceId), (prev) =>
        [...(prev ?? []).filter((i) => i.id !== vars.target.id), updated].sort(
          (a, b) => a.postAt - b.postAt,
        ),
      );
    },
    onError: (err) => setError(errMsg(err, "Could not reschedule message")),
  });

  const busy = actionMutation.isPending || rescheduleMutation.isPending;

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--sl-text-muted)]">
          Messages queued to send automatically on Slack
        </p>
        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && <p className="text-xs text-[var(--sl-danger-text)]">{error}</p>}

      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading scheduled messages...
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
          No scheduled messages. Use the send menu arrow in any composer to schedule a message.
        </div>
      ) : (
        items.map((item) => {
          const conv = channelsById.get(item.channelId);
          const isEditing = editing?.id === item.id;
          return (
            <div
              key={item.id}
              data-scheduled-item={item.id}
              className="rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <CalendarClock className="h-3.5 w-3.5 text-[var(--sl-link)]" />
                  <span className="font-bold text-[var(--sl-text-primary)]">
                    {conv ? formatConversationName(conv) : item.channelId}
                  </span>
                  <span className="rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sl-text-secondary)]">
                    {formatScheduledTime(item.postAt)}
                  </span>
                </div>
                {!isEditing && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Send now"
                      disabled={busy}
                      onClick={() => actionMutation.mutate({ item, action: "send" })}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" />
                      Send now
                    </button>
                    <button
                      type="button"
                      title="Edit & reschedule"
                      disabled={busy}
                      onClick={() => {
                        setError(null);
                        setEditing(item);
                      }}
                      className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Cancel scheduled message"
                      disabled={busy}
                      onClick={() => actionMutation.mutate({ item, action: "cancel" })}
                      className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <RescheduleMessageForm
                  key={item.id}
                  initialText={item.text}
                  initialPostAtIso={toLocalDatetimeValue(item.postAt)}
                  busy={rescheduleMutation.isPending}
                  onCancel={() => {
                    setEditing(null);
                    setError(null);
                  }}
                  onSubmit={async (text, postAtIso) => {
                    const postAt = Math.floor(new Date(postAtIso).getTime() / 1000);
                    if (!Number.isFinite(postAt) || postAt <= Math.floor(Date.now() / 1000)) {
                      setError("Choose a future date and time.");
                      return;
                    }
                    await rescheduleMutation.mutateAsync({ target: item, text, postAt });
                  }}
                />
              ) : (
                <p className="whitespace-pre-wrap text-xs text-[var(--sl-text-secondary)]">
                  {item.text}
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
