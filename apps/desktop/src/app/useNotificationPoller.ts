import { useEffect, useRef } from "react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { dispatchClickableNotification, jumpToNotificationTarget } from "@/lib/notificationJump";
import { loadNotificationKeywords, matchNotificationKeyword } from "@/lib/notificationKeywords";
import {
  getChannelNotificationOverride,
  getNotificationPrefs,
  shouldDeliverChannelNotification,
} from "@/lib/notificationPrefs";
import { useRealtimeStore } from "@/lib/realtimeStore";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";

const POLL_INTERVAL_MS = 15_000;

interface ConvSnapshot {
  lastMessageTs: string | null;
  mentionCount: number;
  hasUnreads: boolean;
}

function summarizeText(raw: string): string {
  const clean = raw
    .replace(/<@[A-Z0-9]+\|([^>]+)>/gi, "@$1")
    .replace(/<#[A-Z0-9]+\|([^>]+)>/gi, "#$1")
    .replace(/<!(here|channel|everyone)(?:\|[^>]+)?>/gi, "@$1")
    .replace(/<(https?:\/\/[^|>\s]+)\|([^>]+)>/gi, "$2")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 140 ? `${clean.slice(0, 140)}…` : clean || "Sent an attachment";
}

function shouldNotifyConversation(
  conv: Conversation,
  prev: ConvSnapshot | undefined,
  wsId: string,
  mode: "all" | "mentions_and_dms" | "off",
  isMuted: boolean,
): boolean {
  if (!conv.lastMessageTs || conv.lastMessageTs === prev?.lastMessageTs) return false;
  if (!conv.hasUnreads && conv.mentionCount <= (prev?.mentionCount ?? 0)) return false;

  const isDm = conv.conversationType === "im" || conv.conversationType === "mpim";
  const hasNewMention = conv.mentionCount > (prev?.mentionCount ?? 0);
  return shouldDeliverChannelNotification({
    globalMode: mode,
    override: getChannelNotificationOverride(wsId, conv.id),
    isMuted,
    isDm,
    mentionsSelf: hasNewMention,
  });
}

/**
 * Background poller that receives live Slack updates every 15s:
 * - Updates sidebar unread/mention badges live
 * - Refreshes the open channel automatically if a new message arrives in it
 * - Dispatches native OS desktop notifications + clickable in-app toasts for new messages/DMs/mentions
 */
export function useNotificationPoller(): void {
  const snapshotsRef = useRef<Map<string, ConvSnapshot>>(new Map());
  const seededWsRef = useRef<string | null>(null);
  const pollingRef = useRef(false);

  useEffect(() => {
    const poll = async () => {
      if (pollingRef.current) return;
      if (useRealtimeStore.getState().connected) return;
      const state = useAppStore.getState();
      const wsId = state.activeWorkspaceId;
      if (!wsId || !state.bootstrapped) return;

      pollingRef.current = true;
      try {
        const fresh = await tauriApi.listConversations(wsId, false);
        if (useAppStore.getState().activeWorkspaceId !== wsId) return;

        // First poll for this workspace seeds the baseline without firing historical notifications
        if (seededWsRef.current !== wsId) {
          const map = new Map<string, ConvSnapshot>();
          for (const c of fresh) {
            map.set(c.id, {
              lastMessageTs: c.lastMessageTs,
              mentionCount: c.mentionCount,
              hasUnreads: c.hasUnreads,
            });
          }
          snapshotsRef.current = map;
          seededWsRef.current = wsId;
          return;
        }

        const current = useAppStore.getState();
        const muted = new Set(current.mutedByWorkspace[wsId] ?? []);
        const ws = current.workspaces.find((w) => w.id === wsId);
        const ownUserId = ws?.userId ?? null;
        const prefs = getNotificationPrefs();
        const isFocused = typeof document !== "undefined" && document.hasFocus();

        // Update sidebar conversations quietly with live unread/mention counts
        useAppStore.setState({ conversations: fresh });

        for (const conv of fresh) {
          const prev = snapshotsRef.current.get(conv.id);
          const tsChanged = Boolean(
            conv.lastMessageTs && conv.lastMessageTs !== prev?.lastMessageTs,
          );
          snapshotsRef.current.set(conv.id, {
            lastMessageTs: conv.lastMessageTs,
            mentionCount: conv.mentionCount,
            hasUnreads: conv.hasUnreads,
          });

          if (!tsChanged) continue;

          // If this is the currently open channel, refresh its messages live
          if (current.activeChannelId === conv.id && current.railView === "home") {
            void current.selectChannel(conv.id, false);
            if (isFocused) continue;
          }

          const keywords = loadNotificationKeywords(wsId);
          const baseShouldNotify = shouldNotifyConversation(
            conv,
            prev,
            wsId,
            prefs.mode,
            muted.has(conv.id),
          );
          if (!baseShouldNotify && (keywords.length === 0 || muted.has(conv.id))) continue;

          // Fetch the latest message to get sender + body preview
          let sender = formatConversationName(conv);
          let body = "New message";
          let latestTs: string | null = conv.lastMessageTs;
          let latestThreadTs: string | null = null;
          let rawText = "";
          try {
            const page = await tauriApi.getMessages(wsId, conv.id, { limit: 1 });
            const latest = page.messages[page.messages.length - 1];
            if (latest) {
              if (ownUserId && latest.userId === ownUserId) continue;
              sender = latest.userName || sender;
              rawText = latest.text;
              body = summarizeText(latest.text);
              latestTs = latest.ts;
              latestThreadTs = latest.threadTs;
            }
          } catch {
            // Fall back to channel title if preview fetch fails
          }

          const matchedKeyword = matchNotificationKeyword(rawText, keywords);
          const isDm = conv.conversationType === "im" || conv.conversationType === "mpim";
          if (
            !baseShouldNotify &&
            !shouldDeliverChannelNotification({
              globalMode: prefs.mode,
              override: getChannelNotificationOverride(wsId, conv.id),
              isMuted: muted.has(conv.id),
              isDm,
              mentionsSelf: false,
              matchesKeyword: Boolean(matchedKeyword),
            })
          ) {
            continue;
          }

          const title = isDm ? sender : `#${conv.name}`;
          const formattedBody = isDm ? body : `${sender}: ${body}`;
          const subtitle = matchedKeyword
            ? `Keyword "${matchedKeyword}"${ws?.name ? ` · ${ws.name}` : ""}`
            : (ws?.name ?? "SlackLite");

          const latestPrefs = getNotificationPrefs();
          if (latestPrefs.mode === "off") continue;

          dispatchClickableNotification({
            title,
            body: formattedBody,
            subtitle,
            sound: latestPrefs.sound,
            target: {
              workspaceId: wsId,
              channelId: conv.id,
              ts: latestTs,
              threadTs: latestThreadTs,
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
      } catch {
        // Silent background poll; errors are surfaced on explicit user actions
      } finally {
        pollingRef.current = false;
      }
    };

    const initialTimer = window.setTimeout(() => void poll(), 4_000);
    const interval = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);
}
