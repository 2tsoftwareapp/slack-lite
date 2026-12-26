import { CornerDownRight, Loader2, RefreshCw, Send } from "lucide-react";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { SlackMessageText } from "@/features/messages/SlackMessageText";
import type { Conversation, Message } from "@/types";

interface SentMessagesTabProps {
  items: Message[];
  loading: boolean;
  channelsById: Map<string, Conversation>;
  onRefresh: () => void;
  onJump: (channelId: string, ts: string) => void;
}

/** Displays the user's recently sent messages from local SQLite history with 1-click jump. */
export function SentMessagesTab({
  items,
  loading,
  channelsById,
  onRefresh,
  onJump,
}: SentMessagesTabProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--sl-text-muted)]">
          Your recently sent messages across channels &amp; DMs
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

      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading sent messages...
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
          No sent messages cached yet. Messages you send will appear here automatically.
        </div>
      ) : (
        items.map((msg) => {
          const conv = channelsById.get(msg.channelId);
          return (
            <button
              key={`${msg.channelId}-${msg.ts}`}
              type="button"
              data-sent-item={msg.ts}
              onClick={() => onJump(msg.channelId, msg.ts)}
              className="block w-full rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4 text-left transition-colors hover:border-[var(--sl-link)]"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <Send className="h-3 w-3 text-[var(--sl-link)]" />
                  <span className="font-bold text-[var(--sl-text-primary)]">
                    {conv ? formatConversationName(conv) : msg.channelId}
                  </span>
                  {msg.threadTs && msg.threadTs !== msg.ts && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.2 text-[10px] text-[var(--sl-text-muted)]">
                      <CornerDownRight className="h-2.5 w-2.5" />
                      Thread reply
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                  {formatSlackDate(msg.ts)} · {formatSlackTs(msg.ts)}
                </span>
              </div>
              <div className="line-clamp-3 text-xs text-[var(--sl-text-secondary)]">
                <SlackMessageText text={msg.text} />
              </div>
            </button>
          );
        })
      )}
    </div>
  );
}
