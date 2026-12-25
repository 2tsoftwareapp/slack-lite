import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Send, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { tokenizeQuery } from "@/lib/searchHits";
import { SlackMessageText } from "@/features/messages/SlackMessageText";

export function ThreadPanel() {
  const {
    activeThreadTs,
    threadMessages,
    threadReq,
    loadingThread,
    sendingMessage,
    highlightedMessageTs,
    highlightQuery,
    closeThread,
    openThread,
    sendMessage,
  } = useAppStore();

  const [reply, setReply] = useState("");
  const highlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);

  if (!activeThreadTs) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || sendingMessage) return;
    const ok = await sendMessage(reply, activeThreadTs);
    if (ok) setReply("");
  };

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]">
      <div className="flex h-12 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
        <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Thread</h2>
        <button
          type="button"
          onClick={closeThread}
          className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {loadingThread ? (
          <div className="flex items-center gap-2 py-6 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading thread...
          </div>
        ) : threadReq.status === "error" && threadReq.error ? (
          <div className="space-y-2 rounded-lg border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] p-3 text-xs text-[var(--sl-danger-text)]">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Failed to load thread
            </div>
            <p>{threadReq.error.message}</p>
            <button
              type="button"
              onClick={() => void openThread(activeThreadTs)}
              className="rounded border border-[var(--sl-danger-border)] px-2 py-1 font-semibold hover:bg-[var(--sl-canvas-hover)]"
            >
              Retry
            </button>
          </div>
        ) : (
          threadMessages.map((msg) => {
            const name = msg.userName || msg.userId || "Unknown";
            const focused = msg.ts === highlightedMessageTs;
            return (
              <div
                key={msg.ts}
                className={
                  focused
                    ? "sl-msg-focused -mx-2 flex items-start gap-2.5 rounded-md px-2 py-1.5"
                    : "flex items-start gap-2.5"
                }
              >
                {msg.avatarUrl ? (
                  <img
                    src={msg.avatarUrl}
                    alt={name}
                    className="h-8 w-8 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-[11px] font-bold text-[var(--sl-text-primary)]">
                    {initialsFrom(name)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="truncate text-[13px] font-bold text-[var(--sl-text-primary)]">
                      {name}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                      {formatSlackTs(msg.ts)}
                    </span>
                  </div>
                  <SlackMessageText text={msg.text} highlightTokens={highlightTokens} />
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-[var(--sl-canvas-border)] p-3">
        <div className="flex items-center gap-1.5 rounded-lg border border-[var(--sl-composer-border)] bg-[var(--sl-composer-bg)] px-3 py-2 focus-within:border-[var(--sl-composer-focus-border)]">
          <input
            type="text"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Reply in thread..."
            className="flex-1 bg-transparent text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!reply.trim() || sendingMessage}
            className="rounded-md bg-[var(--sl-accent)] p-1.5 text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
}
