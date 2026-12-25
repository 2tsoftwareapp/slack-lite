import { useMemo } from "react";
import { PencilLine, Trash2 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatConversationName } from "@/features/channels/formatConversationName";

export function DraftsView() {
  const { drafts, conversations, selectChannel, saveDraft } = useAppStore();
  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );
  const entries = Object.entries(drafts).filter(([, text]) => text.trim().length > 0);

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--sl-canvas-border)] px-6">
        <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Drafts &amp; sent</h1>
        <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)]">
          {entries.length}
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {entries.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No saved drafts. Start typing a message in any channel and it will be saved locally.
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-2.5">
            {entries.map(([channelId, text]) => {
              const conv = channelsById.get(channelId);
              return (
                <div
                  key={channelId}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4 hover:border-[var(--sl-link)]"
                >
                  <button
                    type="button"
                    onClick={() => void selectChannel(channelId, false)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--sl-text-primary)]">
                      <PencilLine className="h-3.5 w-3.5 text-[var(--sl-link)]" />
                      {conv ? formatConversationName(conv) : channelId}
                    </p>
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-[var(--sl-text-secondary)]">
                      {text}
                    </p>
                  </button>
                  <button
                    type="button"
                    title="Discard draft"
                    onClick={() => void saveDraft(channelId, "")}
                    className="rounded-md p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
