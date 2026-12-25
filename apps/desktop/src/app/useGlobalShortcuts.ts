import { useMemo } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { useKeyBindings } from "@/hooks/useKeyListener";
import {
  KEYS,
  createNumberShortcutBindings,
  type KeyBinding,
} from "@/lib/keyboard";

export function useGlobalShortcuts(): void {
  const {
    activePanel,
    workspaces,
    activeWorkspaceId,
    activeChannelId,
    activeThreadTs,
    searchInlineOpen,
    searchOpen,
    setActivePanel,
    setSearchInlineOpen,
    setSearchOpen,
    setHomeSubView,
    setRailView,
    closeThread,
    selectWorkspace,
    selectChannel,
    loadConversations,
  } = useAppStore();

  const bindings = useMemo<KeyBinding[]>(() => {
    const workspaceHotkeys = createNumberShortcutBindings({
      count: workspaces.length,
      modifiers: [{ alt: true }, { ctrl: true }, { mod: true }],
      allowInInput: true,
      onSelect: (index) => {
        const target = workspaces[index];
        if (target) {
          void selectWorkspace(target.id);
        }
      },
    });

    return [
      {
        key: KEYS.K,
        mod: true,
        shift: false,
        allowInInput: true,
        enabled: activePanel === "messages" && Boolean(activeWorkspaceId),
        handler: () => setSearchInlineOpen(!searchInlineOpen),
      },
      {
        key: KEYS.K,
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: activePanel === "messages" && Boolean(activeWorkspaceId),
        handler: () => setRailView("dms"),
      },
      {
        key: "a",
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: activePanel === "messages" && Boolean(activeWorkspaceId),
        handler: () => setHomeSubView("unreads"),
      },
      {
        key: "t",
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: activePanel === "messages" && Boolean(activeWorkspaceId),
        handler: () => setHomeSubView("threads"),
      },
      {
        key: KEYS.ESCAPE,
        allowInInput: true,
        enabled: searchInlineOpen || searchOpen || Boolean(activeThreadTs),
        handler: () => {
          if (searchInlineOpen) {
            setSearchInlineOpen(false);
          } else if (searchOpen) {
            setSearchOpen(false);
          } else if (activeThreadTs) {
            closeThread();
          }
        },
      },
      {
        key: KEYS.COMMA,
        mod: true,
        allowInInput: true,
        handler: () => setActivePanel(activePanel === "settings" ? "messages" : "settings"),
      },
      {
        key: KEYS.M,
        mod: true,
        shift: true,
        allowInInput: true,
        handler: () => setActivePanel(activePanel === "monitor" ? "messages" : "monitor"),
      },
      {
        key: KEYS.R,
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: activePanel === "messages" && Boolean(activeWorkspaceId),
        handler: () => {
          if (activeChannelId) {
            void selectChannel(activeChannelId, true);
          } else if (activeWorkspaceId) {
            void loadConversations(activeWorkspaceId, true);
          }
        },
      },
      ...workspaceHotkeys,
    ];
  }, [
    activeChannelId,
    activePanel,
    activeThreadTs,
    activeWorkspaceId,
    closeThread,
    loadConversations,
    searchInlineOpen,
    searchOpen,
    selectChannel,
    selectWorkspace,
    setActivePanel,
    setHomeSubView,
    setRailView,
    setSearchInlineOpen,
    setSearchOpen,
    workspaces,
  ]);

  useKeyBindings(bindings);
}
