import { useMemo } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS, type KeyBinding } from "@/lib/keyboard";
import type { Conversation, SidebarSectionInfo } from "@/types";
import { type CustomSidebarSection, sortAndGroupChannels } from "./sortAndGroupChannels";
import type { SidebarSortMode } from "./useCustomSections";

export type { CustomSidebarSection };

export function useSidebarSections(params: {
  conversations: Conversation[];
  definedSections: SidebarSectionInfo[];
  sortMode: SidebarSortMode;
  filter: string;
  unreadsOnly: boolean;
  mutedIds: Set<string>;
  activeChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
}) {
  const {
    conversations,
    definedSections,
    sortMode,
    filter,
    unreadsOnly,
    mutedIds,
    activeChannelId,
    onSelectChannel,
  } = params;

  const grouped = useMemo(
    () =>
      sortAndGroupChannels({
        conversations,
        definedSections,
        sortMode,
        filter,
        unreadsOnly,
        mutedIds,
        activeChannelId,
      }),
    [conversations, definedSections, sortMode, filter, unreadsOnly, mutedIds, activeChannelId],
  );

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
