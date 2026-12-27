import type { Conversation, MessagePage } from "@/types";

const MAX_CHANNEL_CACHE = 15;
const LAST_CHANNEL_STORAGE_KEY = "slacklite:last-channel-by-workspace";
const channelPageCache = new Map<string, MessagePage>();
const conversationsCache = new Map<string, Conversation[]>();

export function getCachedConversations(workspaceId: string): Conversation[] | undefined {
  return conversationsCache.get(workspaceId);
}

export function setCachedConversations(workspaceId: string, conversations: Conversation[]): void {
  conversationsCache.set(workspaceId, conversations);
}

export function pickPreferredChannelId(
  conversations: Conversation[],
  candidateId: string | null,
): string | null {
  if (candidateId && conversations.some((c) => c.id === candidateId)) return candidateId;
  const preferred =
    conversations.find((c) => c.isMember && c.name.toLowerCase() === "general") ??
    conversations.find((c) => c.isMember) ??
    conversations[0] ??
    null;
  return preferred?.id ?? null;
}

export function loadLastChannelMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LAST_CHANNEL_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveLastChannelMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(LAST_CHANNEL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getCachedChannelPage(
  workspaceId: string,
  channelId: string,
): MessagePage | undefined {
  return channelPageCache.get(`${workspaceId}:${channelId}`);
}

export function setCachedChannelPage(
  workspaceId: string,
  channelId: string,
  page: MessagePage,
): void {
  const key = `${workspaceId}:${channelId}`;
  channelPageCache.delete(key);
  channelPageCache.set(key, page);
  if (channelPageCache.size > MAX_CHANNEL_CACHE) {
    const oldest = channelPageCache.keys().next().value;
    if (oldest) channelPageCache.delete(oldest);
  }
}

export function patchCachedChannelMessages(
  workspaceId: string,
  channelId: string,
  updater: (messages: MessagePage["messages"]) => MessagePage["messages"],
): void {
  const key = `${workspaceId}:${channelId}`;
  const cached = channelPageCache.get(key);
  if (cached) channelPageCache.set(key, { ...cached, messages: updater(cached.messages) });
}
