import { useMemo, useState } from "react";
import { AlertTriangle, Bell, BellOff, Loader2, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useResizablePanel } from "@/hooks/useResizablePanel";
import { resolveThreadFollowed, useThreadFollowStore } from "@/lib/threadFollowStore";
import { tokenizeQuery } from "@/lib/searchHits";
import { MessageComposer } from "@/features/messages/MessageComposer";
import { MessageItem } from "@/features/messages/MessageItem";
import { ThreadBroadcastCheckbox } from "./ThreadBroadcastCheckbox";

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
    editMessage,
    deleteMessage,
    addReaction,
  } = useAppStore();

  const [alsoSendToChannel, setAlsoSendToChannel] = useState(false);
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
  const isPrivate = activeConv?.conversationType === "private_channel";
  const isDm =
    activeConv?.conversationType === "im" || activeConv?.conversationType === "mpim";
  const channelSubtitle = activeConv ? (isDm ? activeConv.name : `#${activeConv.name}`) : null;
  const replyCount = Math.max(0, threadMessages.length - 1);
  const highlightTokens = useMemo(() => tokenizeQuery(highlightQuery), [highlightQuery]);

  if (!activeThreadTs) return null;

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]"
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
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="shrink-0 text-[15px] font-bold text-[var(--sl-text-primary)]">Thread</h2>
          {channelSubtitle && (
            <span className="truncate text-xs text-[var(--sl-text-muted)]">{channelSubtitle}</span>
          )}
        </div>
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
              onClick={() =>
                toggleFollow(activeWorkspaceId, activeChannelId, activeThreadTs, participated)
              }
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

      <div className="flex-1 overflow-y-auto py-3">
        {loadingThread ? (
          <div className="flex items-center gap-2 px-4 py-6 text-xs text-[var(--sl-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading thread...
          </div>
        ) : threadReq.status === "error" && threadReq.error ? (
          <div className="mx-4 space-y-2 rounded-lg border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] p-3 text-xs text-[var(--sl-danger-text)]">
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
          threadMessages.map((msg, idx) => (
            <div key={msg.ts}>
              {idx === 1 && (
                <div
                  data-thread-replies-divider="true"
                  className="my-2 flex items-center gap-2.5 px-4 text-[11px] font-medium text-[var(--sl-text-muted)]"
                >
                  <span className="shrink-0">
                    {replyCount} {replyCount === 1 ? "reply" : "replies"}
                  </span>
                  <div className="h-px flex-1 bg-[var(--sl-canvas-border)]" />
                </div>
              )}
              <MessageItem
                message={msg}
                compact={false}
                inThread
                isOwn={Boolean(ownUserId && msg.userId === ownUserId)}
                ownUserId={ownUserId}
                focused={msg.ts === highlightedMessageTs}
                highlightTokens={highlightTokens}
                onAddReaction={(ts, emojiName) => void addReaction(ts, emojiName)}
                onEdit={(ts, text) => editMessage(ts, text)}
                onDelete={(ts) => void deleteMessage(ts)}
              />
            </div>
          ))
        )}
      </div>

      {activeChannelId && (
        <div className="shrink-0 pt-1">
          <MessageComposer
            workspaceId={activeWorkspaceId}
            channelId={activeChannelId}
            threadTs={activeThreadTs}
            compact
            placeholder="Reply to thread..."
            sending={sendingMessage}
            footerPrefix={
              <ThreadBroadcastCheckbox
                checked={alsoSendToChannel}
                channelName={activeConv?.name ?? activeChannelId}
                isPrivate={isPrivate}
                isDm={isDm}
                onChange={setAlsoSendToChannel}
              />
            }
            onSend={async (text) => {
              const broadcast = alsoSendToChannel;
              const ok = await sendMessage(text, activeThreadTs, broadcast);
              if (ok && broadcast) setAlsoSendToChannel(false);
              return ok;
            }}
            onFileUploaded={() => void openThread(activeThreadTs)}
          />
        </div>
      )}
    </aside>
  );
}
