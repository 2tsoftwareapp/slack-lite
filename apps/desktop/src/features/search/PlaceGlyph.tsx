import { Bot, Hash, Lock, Users } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import type { Conversation } from "@/types";

/** Compact icon or avatar for a channel or DM (used in quick-find rows and result cards). */
export function PlaceGlyph({ conversation }: { conversation: Conversation }) {
  const name = formatConversationName(conversation);
  const box =
    "flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[var(--sl-text-secondary)]";

  if (conversation.conversationType === "im") {
    if (conversation.avatarUrl) {
      return (
        <img
          src={conversation.avatarUrl}
          alt={name}
          className="h-6 w-6 shrink-0 rounded object-cover"
        />
      );
    }
    return conversation.isBot ? (
      <span className={box}>
        <Bot className="h-3.5 w-3.5" />
      </span>
    ) : (
      <span className={`${box} text-[10px] font-bold`}>{initialsFrom(name)}</span>
    );
  }

  const Icon =
    conversation.conversationType === "private_channel"
      ? Lock
      : conversation.conversationType === "mpim"
        ? Users
        : Hash;
  return (
    <span className={box}>
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}
