import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import {
  getChannelNotificationOverride,
  getNotificationPrefs,
  shouldDeliverChannelNotification,
} from "@/lib/notificationPrefs";
import { formatConversationName } from "@/features/channels/formatConversationName";
import type { Message, RealtimeEvent } from "@/types";

function summarizeRealtimeText(raw: string): string {
  const clean = raw
    .replace(/<@[A-Z0-9]+\|([^>]+)>/gi, "@$1")
    .replace(/<#[A-Z0-9]+\|([^>]+)>/gi, "#$1")
    .replace(/<!(here|channel|everyone)(?:\|[^>]+)?>/gi, "@$1")
    .replace(/<(https?:\/\/[^|>\s]+)\|([^>]+)>/gi, "$2")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 140 ? `${clean.slice(0, 140)}…` : clean || "Sent a message";
}

function patchMessageReactions(
  messages: Message[],
  ts: string,
  reaction: string,
  userId: string,
  added: boolean,
): Message[] {
  return messages.map((m) => {
    if (m.ts !== ts) return m;
    const reactions = [...m.reactions];
    const idx = reactions.findIndex((r) => r.name === reaction);
    if (added) {
      if (idx >= 0) {
        const cur = reactions[idx];
        if (!cur.users.includes(userId)) {
          reactions[idx] = { ...cur, count: cur.count + 1, users: [...cur.users, userId] };
        }
      } else {
        reactions.push({ name: reaction, count: 1, users: [userId] });
      }
    } else if (idx >= 0) {
      const cur = reactions[idx];
      const nextUsers = cur.users.filter((u) => u !== userId);
      const nextCount = Math.max(0, cur.count - 1);
      if (nextCount === 0) reactions.splice(idx, 1);
      else reactions[idx] = { ...cur, count: nextCount, users: nextUsers };
    }
    return { ...m, reactions };
  });
}

async function silentlyRefreshOpenChannel(wsId: string, channelId: string): Promise<void> {
  try {
    const page = await tauriApi.getMessages(wsId, channelId, { limit: 50, forceRefresh: true });
    const latest = useAppStore.getState();
    if (
      latest.activeWorkspaceId !== wsId ||
      latest.activeChannelId !== channelId ||
      latest.messagesHasNewer
    ) {
      return;
    }
    useAppStore.setState({
      messages: page.messages,
      messagesCursor: page.nextCursor,
      messagesHasMore: page.hasMore,
      messagesFromCache: page.fromCache,
    });
  } catch {
    // Non-fatal: next event or manual sync will catch up
  }
}

function handleRealtimeEvent(event: RealtimeEvent): void {
  const state = useAppStore.getState();
  const wsId = state.activeWorkspaceId;
  if (!wsId || event.workspaceId !== wsId) return;

  const rt = useRealtimeStore.getState();

  switch (event.kind) {
    case "connected":
      rt.setConnected(true);
      return;
    case "disconnected":
      rt.setConnected(false);
      return;
    case "user_typing": {
      const ownUserId = state.workspaces.find((w) => w.id === wsId)?.userId;
      if (event.userId !== ownUserId) rt.recordTyping(event.channelId, event.userId);
      return;
    }
    case "presence_change":
      rt.setPresence(event.userId, event.presence);
      return;
    case "channel_marked":
      useAppStore.setState({
        conversations: state.conversations.map((c) =>
          c.id === event.channelId ? { ...c, hasUnreads: false, mentionCount: 0 } : c,
        ),
      });
      return;

    case "message_changed":
      if (state.activeChannelId === event.channelId) {
        useAppStore.setState({
          messages: state.messages.map((m) =>
            m.ts === event.ts ? { ...m, text: event.text, editedTs: event.editedTs } : m,
          ),
          threadMessages: state.threadMessages.map((m) =>
            m.ts === event.ts ? { ...m, text: event.text, editedTs: event.editedTs } : m,
          ),
        });
      }
      return;

    case "message_deleted":
      if (state.activeChannelId === event.channelId) {
        useAppStore.setState({
          messages: state.messages.filter((m) => m.ts !== event.ts),
          threadMessages: state.threadMessages.filter((m) => m.ts !== event.ts),
        });
      }
      return;

    case "reaction_added":
    case "reaction_removed": {
      const added = event.kind === "reaction_added";
      if (state.activeChannelId === event.channelId) {
        useAppStore.setState({
          messages: patchMessageReactions(state.messages, event.ts, event.reaction, event.userId, added),
          threadMessages: patchMessageReactions(
            state.threadMessages,
            event.ts,
            event.reaction,
            event.userId,
            added,
          ),
        });
      }
      return;
    }

    case "message": {
      const ws = state.workspaces.find((w) => w.id === wsId);
      const isOwn = Boolean(ws?.userId && event.userId === ws.userId);
      const isOpenChannel =
        state.activeChannelId === event.channelId &&
        state.activePanel === "messages" &&
        state.railView === "home" &&
        !state.searchOpen;

      if (isOpenChannel) {
        void silentlyRefreshOpenChannel(wsId, event.channelId);
        if (event.threadTs && state.activeThreadTs === event.threadTs) {
          void state.openThread(event.threadTs);
        }
      } else if (!isOwn) {
        useAppStore.setState({
          conversations: state.conversations.map((c) =>
            c.id === event.channelId
              ? { ...c, hasUnreads: true, lastMessageTs: event.ts }
              : c,
          ),
        });
      }

      if (isOwn || (isOpenChannel && typeof document !== "undefined" && document.hasFocus())) {
        return;
      }

      const muted = new Set(state.mutedByWorkspace[wsId] ?? []);
      const prefs = getNotificationPrefs();
      const conv = state.conversations.find((c) => c.id === event.channelId);
      const isDm = conv?.conversationType === "im" || conv?.conversationType === "mpim";
      const mentionsSelf = Boolean(ws?.userId && event.text.includes(`<@${ws.userId}`));
      const allowed = shouldDeliverChannelNotification({
        globalMode: prefs.mode,
        override: getChannelNotificationOverride(wsId, event.channelId),
        isMuted: muted.has(event.channelId),
        isDm,
        mentionsSelf,
      });
      if (!allowed) return;

      const channelLabel = conv ? formatConversationName(conv) : "Slack Lite";
      const preview = summarizeRealtimeText(event.text);
      void tauriApi.sendDesktopNotification(channelLabel, preview, ws?.name ?? null, prefs.sound);
    }
  }
}

export function useRealtimeEvents(): void {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const conversations = useAppStore((s) => s.conversations);
  const workspaces = useAppStore((s) => s.workspaces);

  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) {
      useRealtimeStore.getState().reset();
      void tauriApi.stopRealtime().catch(() => {});
      return;
    }

    void tauriApi.startRealtime(activeWorkspaceId).catch(() => {});

    let unlisten: (() => void) | null = null;
    void tauriApi
      .onRealtimeEvent(handleRealtimeEvent)
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    const pruneInterval = window.setInterval(() => {
      useRealtimeStore.getState().pruneTyping();
    }, 1500);

    return () => {
      window.clearInterval(pruneInterval);
      if (unlisten) unlisten();
    };
  }, [activeWorkspaceId, bootstrapped]);

  // Seed initial presence for DM users + own user and subscribe on RTM socket.
  useEffect(() => {
    if (!bootstrapped || !activeWorkspaceId) return;
    const ids = new Set<string>();
    const ownId = workspaces.find((w) => w.id === activeWorkspaceId)?.userId;
    if (ownId) ids.add(ownId);
    for (const c of conversations) {
      if (c.conversationType === "im" && c.dmUserId && !c.isBot) {
        ids.add(c.dmUserId);
      }
    }
    const list = Array.from(ids);
    if (list.length === 0) return;

    void tauriApi.subscribePresence(list).catch(() => {});
    void tauriApi
      .getUsersPresence(activeWorkspaceId, list)
      .then((map) => {
        if (useAppStore.getState().activeWorkspaceId === activeWorkspaceId) {
          useRealtimeStore.getState().setPresenceMap(map);
        }
      })
      .catch(() => {});
  }, [activeWorkspaceId, bootstrapped, conversations.length, workspaces]);
}
