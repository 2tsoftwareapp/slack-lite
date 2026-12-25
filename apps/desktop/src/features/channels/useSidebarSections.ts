import { useMemo } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS, type KeyBinding } from "@/lib/keyboard";
import { normalizeText } from "@/lib/searchHits";
import type { Conversation } from "@/types";
import { formatConversationName } from "./formatConversationName";

export interface CustomSidebarSection {
  name: string;
  items: Conversation[];
}

export function useSidebarSections(params: {
  conversations: Conversation[];
  filter: string;
  unreadsOnly: boolean;
  mutedIds: Set<string>;
  activeChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
}) {
  const { conversations, filter, unreadsOnly, mutedIds, activeChannelId, onSelectChannel } = params;

  const grouped = useMemo(() => {
    const q = normalizeText(filter.trim());
    const matches = conversations.filter((c) => {
      if (q && !normalizeText(formatConversationName(c)).includes(q)) return false;
      if (unreadsOnly) {
        const isUnread =
          c.id === activeChannelId ||
          c.mentionCount > 0 ||
          (c.hasUnreads && !mutedIds.has(c.id));
        if (!isUnread) return false;
      }
      return true;
    });

    const starred: Conversation[] = [];
    const customMap = new Map<string, Conversation[]>();
    const channels: Conversation[] = [];
    const directMessages: Conversation[] = [];
    const apps: Conversation[] = [];

    for (const conv of matches) {
      if (conv.sectionName === "Starred") {
        starred.push(conv);
        continue;
      }
      if (conv.sectionName) {
        const list = customMap.get(conv.sectionName) ?? [];
        list.push(conv);
        customMap.set(conv.sectionName, list);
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

    const customSections: CustomSidebarSection[] = Array.from(customMap.entries())
      .map(([name, items]) => ({ name, items }))
      .sort(
        (a, b) =>
          (a.items[0]?.sortOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.items[0]?.sortOrder ?? Number.MAX_SAFE_INTEGER),
      );

    const ordered = [
      ...starred,
      ...customSections.flatMap((s) => s.items),
      ...channels,
      ...directMessages,
      ...apps,
    ];
    const orderedIds = ordered.map((c) => c.id);
    const unreadIds = ordered
      .filter((c) => c.mentionCount > 0 || (c.hasUnreads && !mutedIds.has(c.id)))
      .map((c) => c.id);

    return { starred, customSections, channels, directMessages, apps, orderedIds, unreadIds };
  }, [conversations, filter, unreadsOnly, mutedIds, activeChannelId]);

  const navBindings = useMemo<KeyBinding[]>(
    () => [
      {
        key: KEYS.ARROW_UP,
        alt: true,
        shift: false,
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
        shift: false,
        allowInInput: true,
        enabled: grouped.orderedIds.length > 1,
        handler: () => {
          const idx = activeChannelId ? grouped.orderedIds.indexOf(activeChannelId) : -1;
          const next = grouped.orderedIds[(idx + 1) % grouped.orderedIds.length];
          if (next) onSelectChannel(next);
        },
      },
      // Real Slack: Alt + Shift + Up/Down jumps between unread conversations.
      {
        key: KEYS.ARROW_UP,
        alt: true,
        shift: true,
        allowInInput: true,
        enabled: grouped.unreadIds.length > 0,
        handler: () => {
          const idx = activeChannelId ? grouped.unreadIds.indexOf(activeChannelId) : 0;
          const prev =
            grouped.unreadIds[(idx - 1 + grouped.unreadIds.length) % grouped.unreadIds.length];
          if (prev) onSelectChannel(prev);
        },
      },
      {
        key: KEYS.ARROW_DOWN,
        alt: true,
        shift: true,
        allowInInput: true,
        enabled: grouped.unreadIds.length > 0,
        handler: () => {
          const idx = activeChannelId ? grouped.unreadIds.indexOf(activeChannelId) : -1;
          const next = grouped.unreadIds[(idx + 1) % grouped.unreadIds.length];
          if (next) onSelectChannel(next);
        },
      },
    ],
    [activeChannelId, grouped.orderedIds, grouped.unreadIds, onSelectChannel],
  );
  useKeyBindings(navBindings);

  return grouped;
}
