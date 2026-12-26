import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { ThreadOverviewCard } from "./ThreadOverviewCard";

export function ThreadsOverview() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const conversations = useAppStore((s) => s.conversations);
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const threadsQuery = useQuery({
    queryKey: ["threads-overview", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: () => tauriApi.listThreadsOverview(activeWorkspaceId!, 80),
    staleTime: 60_000,
  });

  const channelsById = useMemo(
    () => new Map(conversations.map((c) => [c.id, c])),
    [conversations],
  );
  const threads = threadsQuery.data ?? [];

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-6">
        <div className="flex items-center gap-2">
          <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Threads</h1>
          {threads.length > 0 && (
            <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)]">
              {threads.length}
            </span>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {threadsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading threads...
          </div>
        ) : threads.length === 0 || !activeWorkspaceId ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No cached threads yet. Open channels to sync their discussions.
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6">
            {threads.map((msg) => (
              <ThreadOverviewCard
                key={`${msg.channelId}-${msg.ts}`}
                workspaceId={activeWorkspaceId}
                rootMessage={msg}
                conversation={channelsById.get(msg.channelId)}
                onJumpToChannel={() => void openSearchHit(msg.channelId, msg.ts, msg.ts)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
