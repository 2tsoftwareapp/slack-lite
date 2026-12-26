import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Hash, Lock } from "lucide-react";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { MessageComposer } from "@/features/messages/MessageComposer";
import { MessageItem } from "@/features/messages/MessageItem";
import { ThreadBroadcastCheckbox } from "@/features/threads/ThreadBroadcastCheckbox";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation, Message } from "@/types";

interface ThreadOverviewCardProps {
  workspaceId: string;
  rootMessage: Message;
  conversation?: Conversation;
  onJumpToChannel: () => void;
}

function formatParticipants(root: Message, replies: Message[]): string {
  const names: string[] = [];
  const seen = new Set<string>();
  const push = (n?: string | null) => {
    const clean = n?.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      names.push(clean);
    }
  };
  push(root.userName || root.userId);
  for (const p of root.replyUsers ?? []) push(p.userName || p.userId);
  for (const m of replies) push(m.userName || m.userId);

  if (names.length <= 2) return names.join(" and ");
  if (names.length === 3) return `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `${names[0]}, ${names[1]}, and ${names.length - 2} others`;
}

/** Official Slack-style inline thread card reusing ThreadMessageRow and MessageComposer. */
export function ThreadOverviewCard({
  workspaceId,
  rootMessage,
  conversation,
  onJumpToChannel,
}: ThreadOverviewCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [alsoSend, setAlsoSend] = useState(false);
  const queryClient = useQueryClient();
  const ownUserId = useAppStore(
    (s) => s.workspaces.find((w) => w.id === workspaceId)?.userId ?? null,
  );

  const threadQuery = useQuery({
    queryKey: ["thread-inline", workspaceId, rootMessage.channelId, rootMessage.ts],
    queryFn: () => tauriApi.getThread(workspaceId, rootMessage.channelId, rootMessage.ts),
    staleTime: 60_000,
    retry: false,
  });

  const replyMutation = useMutation({
    mutationFn: ({ text, broadcast }: { text: string; broadcast: boolean }) =>
      tauriApi.sendMessage(workspaceId, rootMessage.channelId, text, rootMessage.ts, broadcast),
    onSuccess: () => {
      setAlsoSend(false);
      void queryClient.invalidateQueries({
        queryKey: ["thread-inline", workspaceId, rootMessage.channelId, rootMessage.ts],
      });
    },
  });

  const reactMutation = useMutation({
    mutationFn: ({ ts, emoji }: { ts: string; emoji: string }) =>
      tauriApi.addReaction(workspaceId, rootMessage.channelId, ts, emoji),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["thread-inline", workspaceId, rootMessage.channelId, rootMessage.ts],
      });
    },
  });

  const allLoaded = threadQuery.data?.messages ?? [];
  const replies = allLoaded.filter((m) => m.ts !== rootMessage.ts);
  const hiddenCount = expanded ? 0 : Math.max(0, replies.length - 2);
  const visibleReplies = expanded ? replies : replies.slice(-2);

  const isPrivate = conversation?.conversationType === "private_channel";
  const isDm =
    conversation?.conversationType === "im" || conversation?.conversationType === "mpim";
  const channelName = conversation ? formatConversationName(conversation) : rootMessage.channelId;
  const participants = formatParticipants(rootMessage, replies);

  return (
    <section data-thread-overview-card={rootMessage.ts} className="space-y-1.5">
      <div className="px-1">
        <button
          type="button"
          onClick={onJumpToChannel}
          className="inline-flex items-center gap-1 text-[14px] font-bold text-[var(--sl-text-primary)] hover:underline"
        >
          {!isDm &&
            (isPrivate ? (
              <Lock className="h-3.5 w-3.5 text-[var(--sl-text-secondary)]" />
            ) : (
              <Hash className="h-3.5 w-3.5 text-[var(--sl-text-secondary)]" />
            ))}
          <span>{channelName}</span>
        </button>
        {participants && <p className="text-xs text-[var(--sl-text-muted)]">{participants}</p>}
      </div>

      <div className="rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-2.5">
        <MessageItem
          message={rootMessage}
          compact={false}
          inThread
          isOwn={Boolean(ownUserId && rootMessage.userId === ownUserId)}
          ownUserId={ownUserId}
          onAddReaction={(ts, emoji) => reactMutation.mutate({ ts, emoji })}
        />

        {hiddenCount > 0 && (
          <button
            type="button"
            data-thread-show-more="true"
            onClick={() => setExpanded(true)}
            className="my-1 ml-14 text-xs font-medium text-[var(--sl-link)] hover:underline"
          >
            Show {hiddenCount} more {hiddenCount === 1 ? "reply" : "replies"}
          </button>
        )}

        {visibleReplies.map((reply) => (
          <MessageItem
            key={reply.ts}
            message={reply}
            compact={false}
            inThread
            isOwn={Boolean(ownUserId && reply.userId === ownUserId)}
            ownUserId={ownUserId}
            onAddReaction={(ts, emoji) => reactMutation.mutate({ ts, emoji })}
          />
        ))}

        <div className="mt-2 px-1">
          {composerOpen ? (
            <MessageComposer
              workspaceId={workspaceId}
              channelId={rootMessage.channelId}
              threadTs={rootMessage.ts}
              compact
              placeholder="Reply to thread..."
              sending={replyMutation.isPending}
              footerPrefix={
                <ThreadBroadcastCheckbox
                  checked={alsoSend}
                  channelName={channelName}
                  isPrivate={isPrivate}
                  isDm={isDm}
                  onChange={setAlsoSend}
                />
              }
              onSend={async (text) => {
                await replyMutation.mutateAsync({ text, broadcast: alsoSend });
                return true;
              }}
            />
          ) : (
            <div className="px-3 pb-1">
              <button
                type="button"
                data-thread-reply-trigger="true"
                onClick={() => setComposerOpen(true)}
                className="w-full rounded-lg border border-[var(--sl-composer-border)] bg-[var(--sl-composer-bg)] px-3 py-2 text-left text-[13px] text-[var(--sl-text-muted)] transition-colors hover:border-[var(--sl-composer-focus-border)]"
              >
                Reply to thread...
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
