import { BellOff, Bot, Hash, Loader2, Lock, Pencil, Star, Users } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn, initialsFrom } from "@/components/ui";
import { useRealtimeStore } from "@/lib/realtimeStore";
import type { Conversation } from "@/types";
import { formatConversationName } from "./formatConversationName";

interface ConversationRowProps {
  conversation: Conversation;
  active: boolean;
  loading?: boolean;
  starring?: boolean;
  isSelfDm: boolean;
  starred: boolean;
  muted?: boolean;
  hasDraft?: boolean;
  onSelect: () => void;
  onToggleStar: () => void;
  onContextMenu?: (x: number, y: number) => void;
}

export function ConversationRow({
  conversation,
  active,
  loading = false,
  starring = false,
  isSelfDm,
  starred,
  muted = false,
  hasDraft = false,
  onSelect,
  onToggleStar,
  onContextMenu,
}: ConversationRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const displayName = formatConversationName(conversation);
  const isIm = conversation.conversationType === "im";
  const isMpim = conversation.conversationType === "mpim";
  const unread = !active && !muted && (conversation.hasUnreads || conversation.mentionCount > 0);
  const presence = useRealtimeStore((s) =>
    isIm && conversation.dmUserId && !conversation.isBot
      ? s.presenceByUser[conversation.dmUserId]
      : undefined,
  );

  // Auto-scroll active channel into view when navigated via Cmd+K or Alt+Up/Down.
  useEffect(() => {
    if (active) {
      rowRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [active]);

  return (
    <div
      ref={rowRef}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/x-slacklite-channel", conversation.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onContextMenu={(e) => {
        if (!onContextMenu) return;
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e.clientX, e.clientY);
      }}
      className={cn(
        "group flex items-center rounded-md pr-1 transition-colors",
        active
          ? "bg-[var(--sl-sidebar-active-bg)] text-[var(--sl-sidebar-active-text)]"
          : unread
            ? "text-[var(--sl-sidebar-text)] hover:bg-[var(--sl-sidebar-hover)]"
            : muted
              ? "text-[var(--sl-sidebar-text-muted)]/60 hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]"
              : "text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]",
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          // On macOS WKWebView, Ctrl+Click dispatches both contextmenu and click.
          if (e.ctrlKey || e.button !== 0) {
            e.preventDefault();
            return;
          }
          onSelect();
        }}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left text-[13px]",
          (active || unread) && "font-semibold",
        )}
      >
        {isIm ? (
          <span className="relative flex h-4.5 w-4.5 shrink-0 items-center justify-center">
            {conversation.avatarUrl ? (
              <img
                src={conversation.avatarUrl}
                alt={displayName}
                className="h-4.5 w-4.5 rounded object-cover"
              />
            ) : conversation.isBot ? (
              <Bot className="h-4 w-4 opacity-85" />
            ) : (
              <span className="flex h-4.5 w-4.5 items-center justify-center rounded bg-black/25 text-[9px] font-bold">
                {initialsFrom(displayName)}
              </span>
            )}
            {presence && (
              <span
                title={presence === "active" ? "Active" : "Away"}
                className={cn(
                  "absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border",
                  presence === "active"
                    ? "border-[var(--sl-sidebar-bg)] bg-[var(--sl-presence-online)]"
                    : "border-[var(--sl-sidebar-text-muted)] bg-[var(--sl-sidebar-bg)]",
                )}
              />
            )}
          </span>
        ) : isMpim ? (
          <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded bg-black/25 font-mono text-[10px] font-semibold">
            {conversation.numMembers ? conversation.numMembers : <Users className="h-3 w-3" />}
          </span>
        ) : conversation.conversationType === "private_channel" ? (
          <Lock className="h-3.5 w-3.5 shrink-0 opacity-85" />
        ) : (
          <Hash className="h-3.5 w-3.5 shrink-0 opacity-85" />
        )}

        <span className="truncate">{displayName}</span>
        {conversation.isExtShared && (
          <span
            title="Slack Connect external organization channel"
            className="shrink-0 rounded bg-[var(--sl-link)]/20 px-1 py-0.2 text-[9px] font-bold tracking-wide text-[var(--sl-link)]"
          >
            EXT
          </span>
        )}
        {isSelfDm && <span className="shrink-0 text-[11px] font-normal opacity-70">(you)</span>}
      </button>

      {hasDraft && !active && (
        <span title="Draft saved" className="mr-1 shrink-0 opacity-75">
          <Pencil className="h-3 w-3" />
        </span>
      )}

      {muted && !active && (
        <span title="Muted" className="mr-1 shrink-0 opacity-60">
          <BellOff className="h-3 w-3" />
        </span>
      )}

      {loading && active ? (
        <Loader2 className="mr-1.5 h-3.5 w-3.5 shrink-0 animate-spin opacity-90" />
      ) : conversation.mentionCount > 0 && !active ? (
        <span className="mr-1 shrink-0 rounded-full bg-[var(--sl-presence-error)] px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
          {conversation.mentionCount}
        </span>
      ) : null}

      <button
        type="button"
        disabled={starring}
        title={starred ? "Remove from Starred" : "Add to Starred"}
        onClick={(e) => {
          e.stopPropagation();
          if (e.ctrlKey || e.button !== 0) {
            e.preventDefault();
            return;
          }
          onToggleStar();
        }}
        className={cn(
          "rounded p-1 transition-opacity",
          starred || starring
            ? "opacity-90 hover:opacity-100"
            : "opacity-0 group-hover:opacity-65 hover:!opacity-100",
        )}
      >
        {starring ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Star className="h-3 w-3" fill={starred ? "currentColor" : "none"} />
        )}
      </button>
    </div>
  );
}
