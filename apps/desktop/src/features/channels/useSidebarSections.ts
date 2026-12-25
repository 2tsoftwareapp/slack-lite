import { useMemo } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS, type KeyBinding } from "@/lib/keyboard";
import type { Conversation } from "@/types";
import { formatConversationName } from "./formatConversationName";

export function useSidebarSections(params: {
  conversations: Conversation[];
  filter: string;
  starredIds: string[];
  activeChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
}) {
  const { conversations, filter, starredIds, activeChannelId, onSelectChannel } = params;

  const grouped = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const starredSet = new Set(starredIds);
    const matches = q
      ? conversations.filter((c) => formatConversationName(c).toLowerCase().includes(q))
      : conversations;

    const starred: Conversation[] = [];
    const channels: Conversation[] = [];
    const directMessages: Conversation[] = [];
    const apps: Conversation[] = [];

    for (const conv of matches) {
      if (starredSet.has(conv.id)) {
        starred.push(conv);
        continue;
      }
      if (conv.conversationType === "im") {
        if (conv.isBot) apps.push(conv);
        else directMessages.push(conv);
      } else if (conv.conversationType === "mpim") {
        directMessages.push(conv);
      } else {
        channels.push(conv);
      }
    }

    const orderedIds = [...starred, ...channels, ...directMessages, ...apps].map((c) => c.id);
    return { starred, channels, directMessages, apps, orderedIds };
  }, [conversations, filter, starredIds]);

  const navBindings = useMemo<KeyBinding[]>(
    () => [
      {
        key: KEYS.ARROW_UP,
        alt: true,
        allowInInput: true,
        enabled: grouped.orderedIds.length > 1,
        handler: () => {
          const idx = activeChannelId ? grouped.orderedIds.indexOf(activeChannelId) : 0;
          const prev =
            grouped.orderedIds[(idx - 1 + grouped.orderedIds.length) % grouped.orderedIds.length];
          if (prev) onSelectChannel(prev);
        },
      },
      {
        key: KEYS.ARROW_DOWN,
        alt: true,
        allowInInput: true,
        enabled: grouped.orderedIds.length > 1,
        handler: () => {
          const idx = activeChannelId ? grouped.orderedIds.indexOf(activeChannelId) : -1;
          const next = grouped.orderedIds[(idx + 1) % grouped.orderedIds.length];
          if (next) onSelectChannel(next);
        },
      },
    ],
    [activeChannelId, grouped.orderedIds, onSelectChannel],
  );
  useKeyBindings(navBindings);

  return grouped;
}
