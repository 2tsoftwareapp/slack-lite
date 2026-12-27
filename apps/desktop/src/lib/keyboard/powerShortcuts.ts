import type { Conversation, Message } from "@/types";

/** Finds the next or previous unread (non-archived) conversation ID for Option+Up / Option+Down cycling. */
export function findNextUnreadChannelId(
  conversations: Conversation[],
  activeChannelId: string | null,
  direction: "next" | "prev",
): string | null {
  const unreads = conversations.filter(
    (c) => !c.isArchived && (c.hasUnreads || c.mentionCount > 0),
  );
  if (unreads.length === 0) return null;
  const idx = activeChannelId ? unreads.findIndex((c) => c.id === activeChannelId) : -1;
  if (idx === -1) {
    return direction === "next" ? unreads[0].id : unreads[unreads.length - 1].id;
  }
  const step = direction === "next" ? 1 : -1;
  return unreads[(idx + step + unreads.length) % unreads.length].id;
}

/** Finds the most recent editable message sent by the current user for Up-arrow in an empty composer. */
export function findLastEditableMessageTs(
  messages: Message[],
  currentUserId: string | null | undefined,
): string | null {
  if (!currentUserId) return null;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (
      m.userId === currentUserId &&
      m.optimisticStatus !== "sending" &&
      m.optimisticStatus !== "failed" &&
      m.text.trim().length > 0
    ) {
      return m.ts;
    }
  }
  return null;
}
