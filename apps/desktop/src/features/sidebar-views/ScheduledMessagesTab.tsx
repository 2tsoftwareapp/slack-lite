import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { CalendarClock, Loader2, Pencil, RefreshCw, Send, Trash2 } from "lucide-react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { scheduledEditSchema } from "@/lib/formSchemas";
import { tauriApi } from "@/services/tauri";
import type { Conversation, ScheduledMessageItem } from "@/types";

interface ScheduledMessagesTabProps {
  workspaceId: string;
  items: ScheduledMessageItem[];
  loading: boolean;
  channelsById: Map<string, Conversation>;
  onRefresh: () => void;
  onItemsChange: (next: ScheduledMessageItem[]) => void;
}

function toLocalDatetimeValue(unixSecs: number): string {
  const d = new Date(unixSecs * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatScheduledTime(unixSecs: number): string {
  return new Date(unixSecs * 1000).toLocaleString(undefined, {
    weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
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
  onItemsChange,
}: ScheduledMessagesTabProps) {
  const [ui, setUi] = useState<{
    editing: ScheduledMessageItem | null;
    busyId: string | null;
    error: string | null;
  }>({ editing: null, busyId: null, error: null });

  const form = useForm({
    defaultValues: { text: "", postAtIso: "" },
    validators: { onSubmit: scheduledEditSchema },
    onSubmit: async ({ value }) => {
      const target = ui.editing;
      if (!target) return;
      const postAt = Math.floor(new Date(value.postAtIso).getTime() / 1000);
      if (!Number.isFinite(postAt) || postAt <= Math.floor(Date.now() / 1000)) {
        setUi((prev) => ({ ...prev, error: "Choose a future date and time." }));
        return;
      }
      setUi((prev) => ({ ...prev, busyId: target.id, error: null }));
      try {
        const updated = await tauriApi.rescheduleMessage(
          workspaceId,
          target.channelId,
          target.id,
          value.text.trim(),
          postAt,
        );
        const next = [...items.filter((i) => i.id !== target.id), updated].sort(
          (a, b) => a.postAt - b.postAt,
        );
        onItemsChange(next);
        setUi({ editing: null, busyId: null, error: null });
      } catch (err) {
        setUi((prev) => ({
          ...prev,
          busyId: null,
          error: errMsg(err, "Could not reschedule message"),
        }));
      }
    },
  });

  const openEdit = (item: ScheduledMessageItem) => {
    form.reset({ text: item.text, postAtIso: toLocalDatetimeValue(item.postAt) });
    setUi({ editing: item, busyId: null, error: null });
  };

  const handleAction = async (item: ScheduledMessageItem, action: "send" | "cancel") => {
    if (ui.busyId) return;
    setUi((prev) => ({ ...prev, busyId: item.id, error: null }));
    try {
      if (action === "send") {
        await tauriApi.sendScheduledNow(workspaceId, item.channelId, item.id, item.text);
      } else {
        await tauriApi.deleteScheduledMessage(workspaceId, item.channelId, item.id);
      }
      onItemsChange(items.filter((i) => i.id !== item.id));
      setUi((prev) => ({ ...prev, busyId: null }));
    } catch (err) {
      setUi((prev) => ({
        ...prev,
        busyId: null,
        error: errMsg(err, action === "send" ? "Could not send now" : "Could not cancel message"),
      }));
    }
  };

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

      {ui.error && <p className="text-xs text-[var(--sl-danger-text)]">{ui.error}</p>}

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
          const isEditing = ui.editing?.id === item.id;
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
                      disabled={ui.busyId !== null}
                      onClick={() => void handleAction(item, "send")}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" />
                      Send now
                    </button>
                    <button
                      type="button"
                      title="Edit & reschedule"
                      disabled={ui.busyId !== null}
                      onClick={() => openEdit(item)}
                      className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Cancel scheduled message"
                      disabled={ui.busyId !== null}
                      onClick={() => void handleAction(item, "cancel")}
                      className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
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
                        onClick={() => setUi((prev) => ({ ...prev, editing: null, error: null }))}
                        className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={ui.busyId !== null}
                        className="inline-flex items-center gap-1 rounded bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] disabled:opacity-50"
                      >
                        {ui.busyId === item.id && <Loader2 className="h-3 w-3 animate-spin" />}
                        Reschedule
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <p className="whitespace-pre-wrap text-xs text-[var(--sl-text-secondary)]">{item.text}</p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
