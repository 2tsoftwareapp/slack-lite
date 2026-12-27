import type { RefObject } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import { extractDirectGifUrl, stripDirectGifUrl } from "@/lib/gifSearch";
import type { Message } from "@/types";
import { MessageAttachments } from "./MessageAttachments";
import { SlackMessageText } from "./SlackMessageText";

interface SplitMessageFeedProps {
  listRef: RefObject<HTMLDivElement | null>;
  workspaceId: string;
  displayName: string;
  messages: Message[];
  loading: boolean;
  error: string | null;
  onOpenThread: (msg: Message) => void;
}

/** Scrollable message feed rendered inside the secondary Split View pane. */
export function SplitMessageFeed({
  listRef,
  workspaceId,
  displayName,
  messages,
  loading,
  error,
  onOpenThread,
}: SplitMessageFeedProps) {
  return (
    <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
      {loading && messages.length === 0 ? (
        <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading {displayName}...
        </div>
      ) : error ? (
        <p className="py-6 text-center text-xs text-[var(--sl-danger-text)]">{error}</p>
      ) : messages.length === 0 ? (
        <p className="py-10 text-center text-xs text-[var(--sl-text-muted)]">
          No messages in {displayName} yet.
        </p>
      ) : (
        messages.map((msg) => {
          const author = msg.userName || msg.userId || "Unknown";
          const hasInlineGif = msg.files.length === 0 && Boolean(extractDirectGifUrl(msg.text));
          const displayText = hasInlineGif ? stripDirectGifUrl(msg.text) : msg.text;
          return (
            <div key={msg.ts} className="flex items-start gap-2 text-xs">
              {msg.avatarUrl ? (
                <img
                  src={msg.avatarUrl}
                  alt={author}
                  className="mt-0.5 h-7 w-7 shrink-0 rounded object-cover"
                />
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
                {(!hasInlineGif || displayText) && (
                  <SlackMessageText
                    text={displayText}
                    hasAttachments={msg.files.length > 0 || msg.attachments.length > 0}
                  />
                )}
                <MessageAttachments
                  workspaceId={workspaceId}
                  messageTs={msg.ts}
                  messageText={msg.text}
                  files={msg.files}
                  attachments={msg.attachments}
                />
                {msg.replyCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenThread(msg)}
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
  );
}
