import { Bot, Hash, Loader2, Lock, Star, Users } from "lucide-react";
import { cn, initialsFrom } from "@/components/ui";
import { formatConversationName } from "./formatConversationName";
import type { Conversation } from "@/types";

interface ConversationRowProps {
  conversation: Conversation;
  active: boolean;
  loading?: boolean;
  isSelfDm: boolean;
  starred: boolean;
  onSelect: () => void;
  onToggleStar: () => void;
}

export function ConversationRow({
  conversation,
  active,
  loading = false,
  isSelfDm,
  starred,
  onSelect,
  onToggleStar,
}: ConversationRowProps) {
  const displayName = formatConversationName(conversation);
  const isIm = conversation.conversationType === "im";
  const isMpim = conversation.conversationType === "mpim";
  const unread = !active && (conversation.hasUnreads || conversation.mentionCount > 0);

  return (
    <div
      className={cn(
        "group flex items-center rounded-md pr-1 transition-colors",
        active
          ? "bg-[var(--sl-sidebar-active-bg)] text-[var(--sl-sidebar-active-text)]"
          : unread
            ? "text-[var(--sl-sidebar-text)] hover:bg-[var(--sl-sidebar-hover)]"
            : "text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left text-[13px]",
          (active || unread) && "font-semibold",
        )}
      >
        {isIm ? (
          conversation.avatarUrl ? (
            <img
              src={conversation.avatarUrl}
              alt={displayName}
              className="h-4.5 w-4.5 shrink-0 rounded object-cover"
            />
          ) : conversation.isBot ? (
            <Bot className="h-4 w-4 shrink-0 opacity-85" />
          ) : (
            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded bg-black/25 text-[9px] font-bold">
              {initialsFrom(displayName)}
            </span>
          )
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
        {isSelfDm && <span className="shrink-0 text-[11px] font-normal opacity-70">(you)</span>}
      </button>

      {loading && active ? (
        <Loader2 className="mr-1.5 h-3.5 w-3.5 shrink-0 animate-spin opacity-90" />
      ) : conversation.mentionCount > 0 && !active ? (
        <span className="mr-1 shrink-0 rounded-full bg-[var(--sl-presence-error)] px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
          {conversation.mentionCount}
        </span>
      ) : null}

      <button
        type="button"
        title={starred ? "Remove from Starred" : "Add to Starred"}
        onClick={(e) => {
          e.stopPropagation();
          onToggleStar();
        }}
        className={cn(
          "rounded p-1 transition-opacity",
          starred
            ? "opacity-90 hover:opacity-100"
            : "opacity-0 group-hover:opacity-65 hover:!opacity-100",
        )}
      >
        <Star className="h-3 w-3" fill={starred ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
