import { useMemo } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { createNumberShortcutBindings, KEYS, type KeyBinding } from "@/lib/keyboard";
import { findNextUnreadChannelId } from "@/lib/keyboard/powerShortcuts";
import { useAppStore } from "@/stores/useAppStore";
import { UI_ZOOM_STEP } from "@/theme";

export function useGlobalShortcuts(): void {
  const {
    activePanel,
    workspaces,
    conversations,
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
    toggleSidebar,
    navBack,
    navForward,
    markChannelRead,
    markAllChannelsRead,
    closeThread,
    selectWorkspace,
    selectChannel,
    loadConversations,
    stepUiZoom,
    resetUiZoom,
  } = useAppStore();

  const bindings = useMemo<KeyBinding[]>(() => {
    const workspaceHotkeys = createNumberShortcutBindings({
      count: workspaces.length,
      modifiers: [{ alt: true }, { ctrl: true }, { mod: true }],
      allowInInput: true,
      onSelect: (index) => {
        const target = workspaces[index];
        if (target) void selectWorkspace(target.id);
      },
    });

    const inMessages = activePanel === "messages" && Boolean(activeWorkspaceId);

    return [
      {
        key: KEYS.K,
        mod: true,
        shift: false,
        allowInInput: true,
        enabled: inMessages,
        handler: () => setSearchInlineOpen(!searchInlineOpen),
      },
      {
        key: KEYS.K,
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: inMessages,
        handler: () => setRailView("dms"),
      },
      {
        key: "a",
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: inMessages,
        handler: () => setHomeSubView("unreads"),
      },
      {
        key: "t",
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: inMessages,
        handler: () => setHomeSubView("threads"),
      },
      // Power-user: Cmd/Ctrl+Shift+D toggles the left channel sidebar.
      {
        key: "d",
        mod: true,
        shift: true,
        allowInInput: true,
        enabled: inMessages,
        handler: toggleSidebar,
      },
      // Power-user: Cmd/Ctrl+[ and Cmd/Ctrl+] navigate Back / Forward in history.
      {
        key: "[",
        mod: true,
        allowInInput: true,
        enabled: Boolean(activeWorkspaceId),
        handler: () => void navBack(),
      },
      {
        key: "]",
        mod: true,
        allowInInput: true,
        enabled: Boolean(activeWorkspaceId),
        handler: () => void navForward(),
      },
      // Power-user: Option+Up / Option+Down cycles unread channels.
      {
        key: KEYS.ARROW_UP,
        alt: true,
        allowInInput: true,
        enabled: inMessages,
        handler: () => {
          const prevId = findNextUnreadChannelId(conversations, activeChannelId, "prev");
          if (prevId) void selectChannel(prevId, false);
        },
      },
      {
        key: KEYS.ARROW_DOWN,
        alt: true,
        allowInInput: true,
        enabled: inMessages,
        handler: () => {
          const nextId = findNextUnreadChannelId(conversations, activeChannelId, "next");
          if (nextId) void selectChannel(nextId, false);
        },
      },
      // Power-user: Shift+Esc marks all channels in the workspace read.
      {
        key: KEYS.ESCAPE,
        shift: true,
        allowInInput: true,
        enabled: inMessages,
        handler: () => void markAllChannelsRead(),
      },
      // Esc closes active search/thread first; otherwise marks the current channel read.
      {
        key: KEYS.ESCAPE,
        shift: false,
        allowInInput: true,
        enabled: searchInlineOpen || searchOpen || Boolean(activeThreadTs),
        handler: () => {
          if (searchInlineOpen) setSearchInlineOpen(false);
          else if (searchOpen) setSearchOpen(false);
          else if (activeThreadTs) closeThread();
        },
      },
      {
        key: KEYS.ESCAPE,
        shift: false,
        allowInInput: false,
        enabled:
          inMessages &&
          Boolean(activeChannelId) &&
          !searchInlineOpen &&
          !searchOpen &&
          !activeThreadTs,
        handler: () => {
          if (activeChannelId) void markChannelRead(activeChannelId);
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
        enabled: inMessages,
        handler: () => {
          if (activeChannelId) void selectChannel(activeChannelId, true);
          else if (activeWorkspaceId) void loadConversations(activeWorkspaceId, true);
        },
      },
      // UI zoom controls: Cmd/Ctrl + '+', '=', '-', '0'
      {
        key: "=",
        mod: true,
        allowInInput: true,
        handler: () => stepUiZoom(UI_ZOOM_STEP),
      },
      {
        key: "+",
        mod: true,
        allowInInput: true,
        handler: () => stepUiZoom(UI_ZOOM_STEP),
      },
      {
        key: "-",
        mod: true,
        allowInInput: true,
        handler: () => stepUiZoom(-UI_ZOOM_STEP),
      },
      {
        key: "0",
        mod: true,
        allowInInput: true,
        handler: () => resetUiZoom(),
      },
      ...workspaceHotkeys,
    ];
  }, [
    activeChannelId,
    activePanel,
    activeThreadTs,
    activeWorkspaceId,
    closeThread,
    conversations,
    loadConversations,
    markAllChannelsRead,
    markChannelRead,
    navBack,
    navForward,
    resetUiZoom,
    searchInlineOpen,
    searchOpen,
    selectChannel,
    selectWorkspace,
    setActivePanel,
    setHomeSubView,
    setRailView,
    setSearchInlineOpen,
    setSearchOpen,
    stepUiZoom,
    toggleSidebar,
    workspaces,
  ]);

  useKeyBindings(bindings);
}
