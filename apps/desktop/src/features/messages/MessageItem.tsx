import { MessageSquareText, SmilePlus, Trash2 } from "lucide-react";
import { formatSlackTs, initialsFrom } from "@/components/ui";
import type { Message } from "@/types";

interface MessageItemProps {
  message: Message;
  dateDivider: string | null;
  onAddReaction: (ts: string, name: string) => void;
  onOpenThread: (threadTs: string) => void;
  onDelete: (ts: string) => void;
}

export function MessageItem({
  message,
  dateDivider,
  onAddReaction,
  onOpenThread,
  onDelete,
}: MessageItemProps) {
  const displayName = message.userName || message.userId || "Unknown";

  return (
    <div>
      {dateDivider && (
        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#262C35]" />
          <span className="font-mono text-[10px] text-[#7D8694]">{dateDivider}</span>
          <div className="h-px flex-1 bg-[#262C35]" />
        </div>
      )}

      <article className="group flex items-start gap-3 rounded-md px-2 py-1.5 hover:bg-[#21262D]">
        {message.avatarUrl ? (
          <img
            src={message.avatarUrl}
            alt={displayName}
            className="mt-0.5 h-8 w-8 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#2A313C] text-[11px] font-semibold text-[#CFD5DD]">
            {initialsFrom(displayName)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold text-[#ECEEF0]">{displayName}</span>
            <span className="font-mono text-[10px] text-[#78818E]">
              {formatSlackTs(message.ts)}
            </span>
            {message.editedTs && <span className="text-[10px] text-[#78818E]">(edited)</span>}
          </div>

          <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#D7DCE2]">
            {message.text || "(empty message)"}
          </p>

          {message.reactions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {message.reactions.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  onClick={() => onAddReaction(message.ts, r.name)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#2E3540] bg-[#16191D] px-2 py-0.5 font-mono text-[11px] text-[#B8C0CA] hover:border-[#414B59]"
                >
                  <span>:{r.name}:</span>
                  <span>{r.count}</span>
                </button>
              ))}
            </div>
          )}

          {message.replyCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenThread(message.threadTs || message.ts)}
              className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6EE7B7] hover:underline"
            >
              <MessageSquareText className="h-3 w-3" />
              {message.replyCount} {message.replyCount === 1 ? "reply" : "replies"}
            </button>
          )}
        </div>

        <div className="hidden shrink-0 items-center gap-1 rounded-md border border-[#2E3540] bg-[#16191D] p-0.5 group-hover:flex">
          <button
            type="button"
            title="Add +1 reaction"
            onClick={() => onAddReaction(message.ts, "+1")}
            className="rounded p-1 text-[#9BA3AE] hover:bg-[#252B34] hover:text-[#ECEEF0]"
          >
            <SmilePlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Open thread"
            onClick={() => onOpenThread(message.threadTs || message.ts)}
            className="rounded p-1 text-[#9BA3AE] hover:bg-[#252B34] hover:text-[#ECEEF0]"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete message"
            onClick={() => onDelete(message.ts)}
            className="rounded p-1 text-[#9BA3AE] hover:bg-[#341E21] hover:text-[#FCA5A5]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </article>
    </div>
  );
}
