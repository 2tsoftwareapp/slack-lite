import { formatConversationName } from "@/features/channels/formatConversationName";
import { dispatchClickableNotification, jumpToNotificationTarget } from "@/lib/notificationJump";
import { loadNotificationKeywords, matchNotificationKeyword } from "@/lib/notificationKeywords";
import {
  getChannelNotificationOverride,
  getNotificationPrefs,
  shouldDeliverChannelNotification,
} from "@/lib/notificationPrefs";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { useThreadFollowStore } from "@/lib/threadFollowStore";
import { tauriApi } from "@/services/tauri";
import { mergeWithPendingOptimistic } from "@/stores/slices/optimisticMessage";
import { useAppStore } from "@/stores/useAppStore";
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
      messages: mergeWithPendingOptimistic(page.messages, latest.messages),
      messagesCursor: page.nextCursor,
      messagesHasMore: page.hasMore,
      messagesFromCache: page.fromCache,
    });
  } catch {
    // Non-fatal: next event or manual sync will catch up
  }
}

export function handleRealtimeEvent(event: RealtimeEvent): void {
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
          messages: patchMessageReactions(
            state.messages,
            event.ts,
            event.reaction,
            event.userId,
            added,
          ),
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
            c.id === event.channelId ? { ...c, hasUnreads: true, lastMessageTs: event.ts } : c,
          ),
        });
      }

      if (isOwn || (isOpenChannel && typeof document !== "undefined" && document.hasFocus()))
        return;

      const muted = new Set(state.mutedByWorkspace[wsId] ?? []);
      const prefs = getNotificationPrefs();
      const conv = state.conversations.find((c) => c.id === event.channelId);
      const isDm = conv?.conversationType === "im" || conv?.conversationType === "mpim";
      const mentionsSelf = Boolean(ws?.userId && event.text.includes(`<@${ws.userId}`));
      const matchedKeyword = matchNotificationKeyword(event.text, loadNotificationKeywords(wsId));
      const threadFollow = event.threadTs
        ? useThreadFollowStore.getState().getOverride(wsId, event.channelId, event.threadTs)
        : null;
      if (
        !shouldDeliverChannelNotification({
          globalMode: prefs.mode,
          override: getChannelNotificationOverride(wsId, event.channelId),
          isMuted: muted.has(event.channelId),
          isDm,
          mentionsSelf,
          matchesKeyword: Boolean(matchedKeyword),
          threadFollow,
        })
      ) {
        return;
      }

      const channelLabel = conv ? formatConversationName(conv) : "Slack Lite";
      const subtitle = matchedKeyword
        ? `Keyword "${matchedKeyword}"${ws?.name ? ` · ${ws.name}` : ""}`
        : (ws?.name ?? null);
      dispatchClickableNotification({
        title: channelLabel,
        body: summarizeRealtimeText(event.text),
        subtitle,
        sound: prefs.sound,
        target: {
          workspaceId: wsId,
          channelId: event.channelId,
          ts: event.ts,
          threadTs: event.threadTs,
        },
        onJump: (target) => {
          const s = useAppStore.getState();
          void jumpToNotificationTarget(target, {
            activeWorkspaceId: s.activeWorkspaceId,
            setActivePanel: s.setActivePanel,
            setRailView: s.setRailView,
            setHomeSubView: s.setHomeSubView,
            setSearchOpen: s.setSearchOpen,
            selectWorkspace: s.selectWorkspace,
            selectChannel: s.selectChannel,
            openSearchHit: s.openSearchHit,
          });
        },
      });
    }
  }
}
