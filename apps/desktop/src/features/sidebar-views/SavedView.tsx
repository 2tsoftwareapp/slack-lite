import { useMemo } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { SlackMessageText } from "@/features/messages/SlackMessageText";

export function SavedView() {
  const { activeWorkspaceId, savedByWorkspace, conversations, openSearchHit, toggleSaveMessage } =
    useAppStore();

  const saved = activeWorkspaceId ? (savedByWorkspace[activeWorkspaceId] ?? []) : [];
  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--sl-canvas-border)] px-6">
        <Bookmark className="h-4 w-4 text-[var(--sl-link)]" />
        <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Saved</h1>
        <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)]">
          {saved.length}
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {saved.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No saved messages yet. Hover any message and click the Bookmark icon to save it here.
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-3">
            {saved.map((msg) => {
              const conv = channelsById.get(msg.channelId);
              return (
                <article
                  key={`${msg.channelId}-${msg.ts}`}
                  className="rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4 hover:border-[var(--sl-link)]"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[var(--sl-text-primary)]">
                        {msg.userName || msg.userId || "Unknown"}
                      </span>
                      {conv && (
                        <span className="text-[var(--sl-text-muted)]">
                          in {formatConversationName(conv)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--sl-text-muted)]">
                        {formatSlackDate(msg.ts)} {formatSlackTs(msg.ts)}
                      </span>
                      <button
                        type="button"
                        title="Remove from Saved"
                        onClick={() => toggleSaveMessage(msg)}
                        className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="line-clamp-4">
                    <SlackMessageText text={msg.text} />
                  </div>
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void openSearchHit(msg.channelId, msg.ts, msg.threadTs)}
                      className="text-xs font-medium text-[var(--sl-link)] hover:underline"
                    >
                      Jump to message →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
