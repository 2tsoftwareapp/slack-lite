import { formatConversationName } from "@/features/channels/formatConversationName";
import type { Conversation, Message, SlackConnectInvite } from "@/types";

export type ActivityCategory =
  | "mentions"
  | "threads"
  | "reactions"
  | "apps"
  | "invitations";

export type ActivityFilter = "all" | ActivityCategory;

export interface ActivityItem {
  id: string;
  category: ActivityCategory;
  title: string;
  subtitle: string;
  preview: string;
  ts: string;
  sortKey: number;
  unread: boolean;
  channelId?: string;
  messageTs?: string;
  threadTs?: string | null;
  inviteId?: string;
  inviteChannelName?: string;
  badgeCount?: number;
}

const READ_IDS_PREFIX = "slacklite:activity-read:";

export function readActivityReadIds(workspaceId: string): Set<string> {
  if (typeof window === "undefined" || !workspaceId) return new Set();
  try {
    const raw = window.localStorage.getItem(`${READ_IDS_PREFIX}${workspaceId}`);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

export function saveActivityReadIds(workspaceId: string, ids: Set<string>): void {
  if (typeof window === "undefined" || !workspaceId) return;
  try {
    const capped = Array.from(ids).slice(-400);
    window.localStorage.setItem(`${READ_IDS_PREFIX}${workspaceId}`, JSON.stringify(capped));
  } catch {
    // Ignore storage errors.
  }
}

function tsToNum(ts?: string | null): number {
  if (!ts) return 0;
  const n = Number(ts);
  return Number.isFinite(n) ? n : 0;
}

export function buildActivityItems(params: {
  ownUserId: string | null;
  conversations: Conversation[];
  threads: Message[];
  messages: Message[];
  invites: SlackConnectInvite[];
  readIds: Set<string>;
}): ActivityItem[] {
  const { ownUserId, conversations, threads, messages, invites, readIds } = params;
  const convMap = new Map(conversations.map((c) => [c.id, c]));
  const items: ActivityItem[] = [];
  const seen = new Set<string>();

  const push = (item: ActivityItem) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    items.push({ ...item, unread: item.unread && !readIds.has(item.id) });
  };

  for (const conv of conversations) {
    const label = formatConversationName(conv);
    if (conv.isBot && (conv.hasUnreads || conv.mentionCount > 0 || conv.lastMessageTs)) {
      push({
        id: `app:${conv.id}:${conv.lastMessageTs ?? "0"}`,
        category: "apps",
        title: label,
        subtitle: "App notification",
        preview: conv.mentionCount > 0 ? `${conv.mentionCount} unread alert(s)` : "Recent app activity",
        ts: conv.lastMessageTs ?? "",
        sortKey: tsToNum(conv.lastMessageTs),
        unread: conv.hasUnreads || conv.mentionCount > 0,
        channelId: conv.id,
        badgeCount: conv.mentionCount > 0 ? conv.mentionCount : undefined,
      });
    } else if (conv.mentionCount > 0) {
      push({
        id: `mention:${conv.id}:${conv.lastMessageTs ?? conv.mentionCount}`,
        category: "mentions",
        title: label,
        subtitle: "Mentioned you",
        preview: `${conv.mentionCount} unread ${conv.mentionCount === 1 ? "mention" : "mentions"}`,
        ts: conv.lastMessageTs ?? "",
        sortKey: tsToNum(conv.lastMessageTs) || Date.now() / 1000,
        unread: true,
        channelId: conv.id,
        badgeCount: conv.mentionCount,
      });
    }
  }

  for (const msg of threads) {
    const conv = convMap.get(msg.channelId);
    const label = conv ? formatConversationName(conv) : msg.channelId;
    const latest = msg.latestReplyTs || msg.ts;
    push({
      id: `thread:${msg.channelId}:${msg.ts}:${msg.replyCount}`,
      category: "threads",
      title: `Thread in ${label}`,
      subtitle: `${msg.replyCount} ${msg.replyCount === 1 ? "reply" : "replies"}`,
      preview: msg.text,
      ts: latest,
      sortKey: tsToNum(latest),
      unread: Boolean(msg.latestReplyTs),
      channelId: msg.channelId,
      messageTs: msg.ts,
      threadTs: msg.threadTs || msg.ts,
    });
  }

  for (const msg of [...messages, ...threads]) {
    if (!ownUserId || msg.userId !== ownUserId) continue;
    for (const r of msg.reactions) {
      const others = r.users.filter((u) => u !== ownUserId);
      if (others.length === 0 && r.count <= 0) continue;
      const conv = convMap.get(msg.channelId);
      const label = conv ? formatConversationName(conv) : msg.channelId;
      push({
        id: `reaction:${msg.channelId}:${msg.ts}:${r.name}`,
        category: "reactions",
        title: `:${r.name}: reaction in ${label}`,
        subtitle: `${r.count} ${r.count === 1 ? "reaction" : "reactions"} on your message`,
        preview: msg.text,
        ts: msg.ts,
        sortKey: tsToNum(msg.ts),
        unread: true,
        channelId: msg.channelId,
        messageTs: msg.ts,
        threadTs: msg.threadTs,
      });
    }
  }

  for (const inv of invites) {
    if (inv.status !== "pending") continue;
    push({
      id: `invite:${inv.id}`,
      category: "invitations",
      title: `#${inv.channelName}`,
      subtitle: `Slack Connect invitation (${inv.direction})`,
      preview: inv.invitingTeamName
        ? `From ${inv.invitingTeamName}`
        : "Pending external channel invitation",
      ts: inv.dateCreated ? `${inv.dateCreated}.000000` : "",
      sortKey: inv.dateCreated ?? 0,
      unread: true,
      inviteId: inv.id,
      inviteChannelName: inv.channelName,
      channelId: inv.channelId ?? undefined,
    });
  }

  return items.sort((a, b) => b.sortKey - a.sortKey);
}

export function filterActivityItems(
  items: ActivityItem[],
  filter: ActivityFilter,
  unreadsOnly: boolean,
): ActivityItem[] {
  return items.filter((item) => {
    if (filter !== "all" && item.category !== filter) return false;
    if (unreadsOnly && !item.unread) return false;
    return true;
  });
}
