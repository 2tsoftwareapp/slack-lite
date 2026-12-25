import { Bell, MessageSquare, Plus } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";

export function DmsView() {
  const { conversations, selectChannel, setNewDmOpen } = useAppStore();
  const dms = conversations.filter(
    (c) => (c.conversationType === "im" && !c.isBot) || c.conversationType === "mpim",
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-6">
        <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Direct messages</h1>
        <button
          type="button"
          onClick={() => setNewDmOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          New message
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="mx-auto max-w-3xl space-y-2">
          {dms.map((dm) => {
            const name = formatConversationName(dm);
            return (
              <button
                key={dm.id}
                type="button"
                onClick={() => void selectChannel(dm.id, false)}
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 text-left hover:border-[var(--sl-link)]"
              >
                {dm.avatarUrl ? (
                  <img src={dm.avatarUrl} alt={name} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
                    {initialsFrom(name)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[var(--sl-text-primary)]">{name}</p>
                  <p className="text-[11px] text-[var(--sl-text-muted)]">
                    {dm.lastMessageTs
                      ? `Last message ${formatSlackDate(dm.lastMessageTs)} at ${formatSlackTs(dm.lastMessageTs)}`
                      : "Direct message"}
                  </p>
                </div>
                {dm.mentionCount > 0 ? (
                  <span className="rounded-full bg-[var(--sl-presence-error)] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {dm.mentionCount}
                  </span>
                ) : dm.hasUnreads ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--sl-link)]" />
                ) : (
                  <MessageSquare className="h-4 w-4 text-[var(--sl-text-muted)]" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}

export function ActivityView() {
  const { conversations, selectChannel } = useAppStore();
  const mentions = conversations.filter((c) => c.mentionCount > 0);

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--sl-canvas-border)] px-6">
        <Bell className="h-4 w-4 text-[var(--sl-link)]" />
        <h1 className="text-[15px] font-bold text-[var(--sl-text-primary)]">Activity</h1>
      </header>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {mentions.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
            No unread mentions or alerts right now.
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-2.5">
            {mentions.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => void selectChannel(conv.id, false)}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 text-left hover:border-[var(--sl-link)]"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--sl-text-primary)]">
                    {formatConversationName(conv)}
                  </p>
                  <p className="text-xs text-[var(--sl-text-muted)]">
                    {conv.mentionCount} unread {conv.mentionCount === 1 ? "mention" : "mentions"}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--sl-presence-error)] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  {conv.mentionCount}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
