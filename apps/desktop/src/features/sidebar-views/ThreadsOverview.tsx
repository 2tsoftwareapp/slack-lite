import { useEffect, useMemo } from "react";
import { Loader2, MessageSquareText } from "lucide-react";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { useAppStore } from "@/stores/useAppStore";
import { tauriApi } from "@/services/tauri";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { SlackMessageText } from "@/features/messages/SlackMessageText";

export function ThreadsOverview() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const threadsReq = useAsyncAction({
    key: "sidebar:threads",
    mode: "latest",
    task: (wsId: string) => tauriApi.listThreadsOverview(wsId, 80),
  });

  useEffect(() => {
    if (activeWorkspaceId) void threadsReq.run(activeWorkspaceId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId]);

  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );
  const threads = threadsReq.data ?? [];

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-6">
        <div className="flex items-center gap-2">
          <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Threads</h1>
          <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)]">
            {threads.length}
          </span>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {threadsReq.loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading threads...
          </div>
        ) : threads.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No cached threads yet. Open channels to sync their discussions.
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-3">
            {threads.map((msg) => {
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
                    <span className="font-mono text-[11px] text-[var(--sl-text-muted)]">
                      {formatSlackDate(msg.ts)} {formatSlackTs(msg.ts)}
                    </span>
                  </div>
                  <div className="line-clamp-3">
                    <SlackMessageText text={msg.text} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sl-link)]">
                      <MessageSquareText className="h-3.5 w-3.5" />
                      {msg.replyCount} {msg.replyCount === 1 ? "reply" : "replies"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void openSearchHit(msg.channelId, msg.ts, msg.ts)}
                      className="text-xs font-medium text-[var(--sl-link)] hover:underline"
                    >
                      Open thread →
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
