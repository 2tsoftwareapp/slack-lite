import { CheckCheck, Hash, Lock, MessageSquare } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";

export function UnreadsView() {
  const {
    conversations,
    activeWorkspaceId,
    mutedByWorkspace,
    selectChannel,
    markChannelRead,
    markAllChannelsRead,
  } = useAppStore();

  const muted = new Set(activeWorkspaceId ? (mutedByWorkspace[activeWorkspaceId] ?? []) : []);
  const unreads = conversations.filter(
    (c) => c.mentionCount > 0 || (c.hasUnreads && !muted.has(c.id)),
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-6">
        <div className="flex items-center gap-2">
          <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">All unreads</h1>
          <span className="rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--sl-text-secondary)]">
            {unreads.length}
          </span>
        </div>
        {unreads.length > 0 && (
          <button
            type="button"
            onClick={() => void markAllChannelsRead()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all as read
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {unreads.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            You&apos;re all caught up! No unread channels or direct messages.
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-2.5">
            {unreads.map((conv) => {
              const Icon =
                conv.conversationType === "private_channel"
                  ? Lock
                  : conv.conversationType === "im" || conv.conversationType === "mpim"
                    ? MessageSquare
                    : Hash;
              return (
                <div
                  key={conv.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 hover:border-[var(--sl-link)]"
                >
                  <button
                    type="button"
                    onClick={() => void selectChannel(conv.id, false)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--sl-text-secondary)]" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
                        {formatConversationName(conv)}
                      </p>
                      {conv.lastMessageTs && (
                        <p className="text-[11px] text-[var(--sl-text-muted)]">
                          Latest activity {formatSlackDate(conv.lastMessageTs)} at{" "}
                          {formatSlackTs(conv.lastMessageTs)}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    {conv.mentionCount > 0 && (
                      <span className="rounded-full bg-[var(--sl-presence-error)] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {conv.mentionCount}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void markChannelRead(conv.id)}
                      className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:text-[var(--sl-text-primary)]"
                    >
                      Mark read
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
