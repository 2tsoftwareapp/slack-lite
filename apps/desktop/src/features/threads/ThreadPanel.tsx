import { useMemo, useRef, useState } from "react";
import { AlertTriangle, Bell, BellOff, Loader2, SmilePlus, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useResizablePanel } from "@/hooks/useResizablePanel";
import { resolveThreadFollowed, useThreadFollowStore } from "@/lib/threadFollowStore";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { tokenizeQuery } from "@/lib/searchHits";
import { SlackMessageText } from "@/features/messages/SlackMessageText";
import { MessageAttachments } from "@/features/messages/MessageAttachments";
import { MessageReactionsBar } from "@/features/messages/MessageReactionsBar";
import { EmojiPickerPopover } from "@/features/messages/EmojiPickerPopover";
import { MessageComposer } from "@/features/messages/MessageComposer";

export function ThreadPanel() {
  const {
    workspaces,
    conversations,
    activeWorkspaceId,
    activeChannelId,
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
    addReaction,
  } = useAppStore();

  const [reactingTs, setReactingTs] = useState<string | null>(null);
  const [alsoSendToChannel, setAlsoSendToChannel] = useState(false);
  const reactBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const { width, dragging, startResize, resetWidth } = useResizablePanel({
    storageKey: "slacklite:thread-panel-width",
    defaultWidth: 400,
    minWidth: 300,
    maxWidth: 680,
    side: "right",
  });
  const ownUserId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId ?? null;
  const followOverride = useThreadFollowStore((s) =>
    activeWorkspaceId && activeChannelId && activeThreadTs
      ? (s.byWorkspace[activeWorkspaceId]?.[`${activeChannelId}:${activeThreadTs}`] ??
          s.getOverride(activeWorkspaceId, activeChannelId, activeThreadTs))
      : null,
  );
  const toggleFollow = useThreadFollowStore((s) => s.toggleFollow);
  const participated = Boolean(ownUserId && threadMessages.some((m) => m.userId === ownUserId));
  const isFollowing = resolveThreadFollowed(followOverride, participated);
  const activeConv = conversations.find((c) => c.id === activeChannelId) ?? null;
  const broadcastLabel =
    activeConv && activeConv.conversationType !== "im" && activeConv.conversationType !== "mpim"
      ? `Also send to #${activeConv.name}`
      : "Also send to this conversation";
  const highlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);

  if (!activeThreadTs) return null;

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize · Double-click to reset"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        onDoubleClick={resetWidth}
        className={`absolute top-0 -left-1 z-20 h-full w-2 cursor-col-resize transition-colors ${
          dragging ? "bg-[var(--sl-link)]/70" : "hover:bg-[var(--sl-link)]/50"
        }`}
      />
      <div className="flex h-12 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
        <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Thread</h2>
        <div className="flex items-center gap-1.5">
          {activeWorkspaceId && activeChannelId && (
            <button
              type="button"
              data-thread-follow-btn="true"
              data-thread-followed={isFollowing ? "true" : "false"}
              title={
                isFollowing
                  ? "Turn off notifications for replies"
                  : "Get notified about new replies"
              }
              onClick={() => toggleFollow(activeWorkspaceId, activeChannelId, activeThreadTs, participated)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                isFollowing
                  ? "border-[var(--sl-link)]/50 bg-[var(--sl-link)]/10 text-[var(--sl-link)] hover:bg-[var(--sl-link)]/20"
                  : "border-[var(--sl-canvas-border)] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {isFollowing ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
              {isFollowing ? "Following" : "Follow"}
            </button>
          )}
          <button
            type="button"
            onClick={closeThread}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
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
                  (focused
                    ? "sl-msg-focused -mx-2 rounded-md px-2 py-1.5"
                    : "rounded-md px-1 py-1 hover:bg-[var(--sl-canvas-hover)]") +
                  " group relative flex items-start gap-2.5"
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
                  <SlackMessageText
                    text={msg.text}
                    hasAttachments={msg.files.length > 0 || msg.attachments.length > 0}
                    highlightTokens={highlightTokens}
                  />
                  <MessageAttachments
                    workspaceId={msg.workspaceId}
                    files={msg.files}
                    attachments={msg.attachments}
                    highlightTokens={highlightTokens}
                  />
                  <MessageReactionsBar
                    reactions={msg.reactions}
                    ownUserId={ownUserId}
                    onReact={(emojiName) => void addReaction(msg.ts, emojiName)}
                  />
                </div>
                <button
                  ref={(el) => {
                    reactBtnRefs.current[msg.ts] = el;
                  }}
                  type="button"
                  title="Add reaction"
                  onClick={() => setReactingTs((cur) => (cur === msg.ts ? null : msg.ts))}
                  className={`absolute top-1 right-1 rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-elevated)] hover:text-[var(--sl-text-primary)] ${
                    reactingTs === msg.ts ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <SmilePlus className="h-3.5 w-3.5" />
                </button>
                {reactingTs === msg.ts && (
                  <EmojiPickerPopover
                    anchorRef={{ current: reactBtnRefs.current[msg.ts] ?? null }}
                    onSelect={(emojiName) => void addReaction(msg.ts, emojiName)}
                    onClose={() => setReactingTs(null)}
                  />
                )}
              </div>
            );
          })
        )}
      </div>

      {activeChannelId && (
        <div className="border-t border-[var(--sl-canvas-border)] pt-2">
          <MessageComposer
            workspaceId={activeWorkspaceId}
            channelId={activeChannelId}
            threadTs={activeThreadTs}
            placeholder="Reply..."
            sending={sendingMessage}
            onSend={async (text) => {
              const broadcast = alsoSendToChannel;
              const ok = await sendMessage(text, activeThreadTs, broadcast);
              if (ok && broadcast) setAlsoSendToChannel(false);
              return ok;
            }}
            onFileUploaded={() => void openThread(activeThreadTs)}
          />
          <label className="flex cursor-pointer items-center gap-2 px-5 pb-3 text-xs text-[var(--sl-text-secondary)] select-none">
            <input
              type="checkbox"
              data-thread-broadcast-checkbox="true"
              checked={alsoSendToChannel}
              onChange={(e) => setAlsoSendToChannel(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[var(--sl-canvas-border)] accent-[var(--sl-link)]"
            />
            <span>{broadcastLabel}</span>
          </label>
        </div>
      )}
    </aside>
  );
}
