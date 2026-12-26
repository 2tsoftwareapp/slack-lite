import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, ChevronRight, Hash, Loader2, Lock, MessageSquare, RefreshCw, X } from "lucide-react";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useResizablePanel } from "@/hooks/useResizablePanel";
import { useSplitViewStore } from "@/lib/splitViewStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";
import { MessageAttachments } from "./MessageAttachments";
import { MessageComposer } from "./MessageComposer";
import { SlackMessageText } from "./SlackMessageText";
import { SplitThreadView } from "./SplitThreadView";

interface SplitPaneState {
  messages: Message[];
  activeThreadRoot: Message | null;
  loading: boolean;
  sending: boolean;
  error: string | null;
}

const INITIAL_STATE: SplitPaneState = {
  messages: [], activeThreadRoot: null, loading: false, sending: false, error: null,
};

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

/** Resizable side-by-side Split View pane for viewing & replying in a second channel or DM. */
export function SplitChannelPane() {
  const splitChannelId = useSplitViewStore((s) => s.splitChannelId);
  const openSplit = useSplitViewStore((s) => s.openSplit);
  const closeSplit = useSplitViewStore((s) => s.closeSplit);

  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const activeChannelId = useAppStore((s) => s.activeChannelId);
  const conversations = useAppStore((s) => s.conversations);
  const selectChannel = useAppStore((s) => s.selectChannel);

  const [pane, setPane] = useState<SplitPaneState>(INITIAL_STATE);
  const listRef = useRef<HTMLDivElement>(null);

  const { width, dragging, startResize, resetWidth } = useResizablePanel({
    storageKey: "slacklite:split-panel-width",
    defaultWidth: 440,
    minWidth: 320,
    maxWidth: 760,
    side: "right",
  });

  const channel = conversations.find((c) => c.id === splitChannelId) ?? null;

  useEffect(() => {
    if (!activeWorkspaceId || !splitChannelId) return;
    if (!conversations.some((c) => c.id === splitChannelId)) closeSplit();
  }, [activeWorkspaceId, splitChannelId, conversations, closeSplit]);

  const loadMessages = async (forceRefresh = false) => {
    if (!activeWorkspaceId || !splitChannelId) return;
    setPane((p) => ({ ...p, loading: true, error: null }));
    try {
      const page = await tauriApi.getMessages(activeWorkspaceId, splitChannelId, {
        limit: 40,
        forceRefresh,
      });
      setPane((p) => ({ ...p, messages: page.messages, loading: false }));
      requestAnimationFrame(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      });
    } catch (err) {
      setPane((p) => ({ ...p, loading: false, error: errMsg(err, "Could not load messages") }));
    }
  };

  useEffect(() => {
    if (!activeWorkspaceId || !splitChannelId) {
      setPane(INITIAL_STATE);
      return;
    }
    setPane((p) => ({ ...p, activeThreadRoot: null }));
    void loadMessages(false);
  }, [activeWorkspaceId, splitChannelId]);

  if (!activeWorkspaceId || !channel) return null;

  const displayName = formatConversationName(channel);
  const Icon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "im" || channel.conversationType === "mpim"
        ? MessageSquare
        : Hash;

  const handleSwap = () => {
    const prevMain = activeChannelId;
    void selectChannel(channel.id, false);
    if (prevMain && prevMain !== channel.id) openSplit(prevMain);
    else closeSplit();
  };

  const handleSend = async (text: string): Promise<boolean> => {
    setPane((p) => ({ ...p, sending: true, error: null }));
    try {
      const created = await tauriApi.sendMessage(activeWorkspaceId, channel.id, text);
      setPane((p) => ({ ...p, sending: false, messages: [...p.messages, created] }));
      requestAnimationFrame(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      });
      return true;
    } catch (err) {
      setPane((p) => ({ ...p, sending: false, error: errMsg(err, "Failed to send message") }));
      return false;
    }
  };

  return (
    <aside
      data-split-pane="true"
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize split view · Double-click to reset"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        onDoubleClick={resetWidth}
        className={`absolute top-0 -left-1 z-20 h-full w-2 cursor-col-resize transition-colors ${
          dragging ? "bg-[var(--sl-link)]/70" : "hover:bg-[var(--sl-link)]/50"
        }`}
      />

      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--sl-canvas-border)] px-3.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-primary)]" />
          <span className="truncate text-sm font-bold text-[var(--sl-text-primary)]">{displayName}</span>
          <span className="shrink-0 rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sl-text-muted)]">Split</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            title="Swap with main pane"
            onClick={handleSwap}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Refresh split pane"
            disabled={pane.loading}
            onClick={() => void loadMessages(true)}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${pane.loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            title="Close split view"
            onClick={closeSplit}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {pane.activeThreadRoot ? (
        <SplitThreadView
          workspaceId={activeWorkspaceId}
          channelId={channel.id}
          channelLabel={displayName}
          rootMessage={pane.activeThreadRoot}
          onBack={() => setPane((p) => ({ ...p, activeThreadRoot: null }))}
        />
      ) : (
        <>
          <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
            {pane.loading && pane.messages.length === 0 ? (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading {displayName}...
              </div>
            ) : pane.error ? (
              <p className="py-6 text-center text-xs text-[var(--sl-danger-text)]">{pane.error}</p>
            ) : pane.messages.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--sl-text-muted)]">
                No messages in {displayName} yet.
              </p>
            ) : (
              pane.messages.map((msg) => {
                const author = msg.userName || msg.userId || "Unknown";
                return (
                  <div key={msg.ts} className="flex items-start gap-2 text-xs">
                    {msg.avatarUrl ? (
                      <img src={msg.avatarUrl} alt={author} className="mt-0.5 h-7 w-7 shrink-0 rounded object-cover" />
                    ) : (
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[10px] font-bold text-[var(--sl-text-primary)]">
                        {initialsFrom(author)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-bold text-[var(--sl-text-primary)]">{author}</span>
                        <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                          {formatSlackTs(msg.ts)}
                        </span>
                      </div>
                      <SlackMessageText text={msg.text} hasAttachments={msg.files.length > 0 || msg.attachments.length > 0} />
                      <MessageAttachments workspaceId={activeWorkspaceId} files={msg.files} attachments={msg.attachments} />
                      {msg.replyCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setPane((p) => ({ ...p, activeThreadRoot: msg }))}
                          className="mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
                        >
                          {msg.replyCount} {msg.replyCount === 1 ? "reply" : "replies"}
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <MessageComposer
            workspaceId={activeWorkspaceId}
            channelId={channel.id}
            placeholder={`Message ${displayName}`}
            sending={pane.sending}
            onSend={handleSend}
            onFileUploaded={() => void loadMessages(true)}
          />
        </>
      )}
    </aside>
  );
}
