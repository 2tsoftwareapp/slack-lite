import type { Message, Workspace } from "@/types";

let lastOptimisticMicro = 0;

/** Generates a monotonically increasing Slack-compatible timestamp string for optimistic messages. */
export function nextOptimisticTs(): string {
  const nowMicro = Date.now() * 1000;
  const micro = nowMicro > lastOptimisticMicro ? nowMicro : lastOptimisticMicro + 1;
  lastOptimisticMicro = micro;
  const secs = Math.floor(micro / 1_000_000);
  const frac = String(micro % 1_000_000).padStart(6, "0");
  return `${secs}.${frac}`;
}

export function createOptimisticMessage(
  state: {
    workspaces: Pick<Workspace, "id" | "userId" | "userName">[];
    messages?: Pick<Message, "userId" | "userName" | "avatarUrl">[];
  },
  workspaceId: string,
  channelId: string,
  text: string,
  threadTs?: string,
): Message {
  const ws = state.workspaces.find((w) => w.id === workspaceId);
  const ownUserId = ws?.userId ?? null;
  const ownRecent = ownUserId
    ? state.messages?.find((m) => m.userId === ownUserId && (m.avatarUrl || m.userName))
    : undefined;
  const ts = nextOptimisticTs();
  return {
    workspaceId,
    channelId,
    ts,
    userId: ownUserId,
    userName: ownRecent?.userName || ws?.userName || "You",
    avatarUrl: ownRecent?.avatarUrl ?? null,
    text,
    threadTs: threadTs ?? null,
    replyCount: 0,
    editedTs: null,
    deleted: false,
    reactions: [],
    files: [],
    attachments: [],
    createdAt: Math.floor(Date.now() / 1000),
    optimisticStatus: "sending",
  };
}

/** Replaces a pending optimistic message with the confirmed server message, avoiding duplicates. */
export function reconcileOptimisticSuccess(
  list: Message[],
  tempTs: string,
  created: Message,
): Message[] {
  const alreadyConfirmed = list.some((m) => m.ts === created.ts && m.ts !== tempTs);
  if (alreadyConfirmed) {
    return list.filter((m) => m.ts !== tempTs);
  }
  const hasTemp = list.some((m) => m.ts === tempTs);
  if (!hasTemp) return [...list, created];
  return list.map((m) => (m.ts === tempTs ? created : m));
}

export function markOptimisticFailed(list: Message[], tempTs: string): Message[] {
  return list.map((m) => (m.ts === tempTs ? { ...m, optimisticStatus: "failed" } : m));
}

export function removeOptimisticMessage(list: Message[], tempTs: string): Message[] {
  return list.filter((m) => m.ts !== tempTs);
}

/** Preserves in-flight/failed optimistic messages when a background refresh replaces channel history. */
export function mergeWithPendingOptimistic(
  serverMessages: Message[],
  currentMessages: Message[],
): Message[] {
  const pending = currentMessages.filter(
    (m) => m.optimisticStatus === "sending" || m.optimisticStatus === "failed",
  );
  if (pending.length === 0) return serverMessages;
  const serverIds = new Set(serverMessages.map((m) => m.ts));
  const keep = pending.filter((m) => !serverIds.has(m.ts));
  return keep.length > 0 ? [...serverMessages, ...keep] : serverMessages;
}

/** Optimistically toggles a reaction emoji for a user on the matching message in a list. */
export function toggleReactionInList(
  list: Message[],
  ts: string,
  cleanName: string,
  ownUserId: string,
): Message[] {
  return list.map((m) => {
    if (m.ts !== ts) return m;
    const existing = m.reactions.find((r) => r.name === cleanName);
    if (!existing) {
      return {
        ...m,
        reactions: [...m.reactions, { name: cleanName, count: 1, users: [ownUserId] }],
      };
    }
    const already = existing.users.includes(ownUserId);
    const nextUsers = already
      ? existing.users.filter((u) => u !== ownUserId)
      : [...existing.users, ownUserId];
    const nextCount = already ? Math.max(0, existing.count - 1) : existing.count + 1;
    const nextReactions =
      nextCount === 0
        ? m.reactions.filter((r) => r.name !== cleanName)
        : m.reactions.map((r) =>
            r.name === cleanName ? { ...r, count: nextCount, users: nextUsers } : r,
          );
    return { ...m, reactions: nextReactions };
  });
}
