import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronDown, ChevronRight, Hash, X } from "lucide-react";
import { useState } from "react";
import { formatSlackDate, formatSlackTs, initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { dismissUnfurlKey, isUnfurlDismissed, type SlackPermalink } from "./linkUnfurl";
import { SlackMessageText } from "./SlackMessageText";

interface SlackQuoteCardProps {
  workspaceId: string;
  dismissKey: string;
  permalink: SlackPermalink;
}

/** Inline quoted message preview card rendered when a message links to another Slack message. */
export function SlackQuoteCard({ workspaceId, dismissKey, permalink }: SlackQuoteCardProps) {
  const [dismissed, setDismissed] = useState(() => isUnfurlDismissed(dismissKey));
  const [collapsed, setCollapsed] = useState(false);

  const channel = useAppStore((s) => s.conversations.find((c) => c.id === permalink.channelId));
  const openSearchHit = useAppStore((s) => s.openSearchHit);

  const quoteQuery = useQuery({
    queryKey: ["slackQuote", workspaceId, permalink.channelId, permalink.ts],
    queryFn: async () => {
      const page = await tauriApi.getMessagesAround(
        workspaceId,
        permalink.channelId,
        permalink.ts,
        5,
      );
      return page.messages.find((m) => m.ts === permalink.ts) ?? page.messages[0] ?? null;
    },
    enabled: !dismissed && Boolean(workspaceId),
    staleTime: 5 * 60_000,
  });

  if (dismissed || !quoteQuery.data) return null;

  const quoted = quoteQuery.data;
  const author = quoted.userName || quoted.userId || "Unknown";
  const channelLabel = channel ? formatConversationName(channel) : permalink.channelId;

  return (
    <div
      data-slack-quote-card={`${permalink.channelId}:${permalink.ts}`}
      className="group/quote flex max-w-xl overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/80 text-xs"
    >
      <div className="w-1 shrink-0 bg-[var(--sl-text-muted)]/60" />

      <div className="min-w-0 flex-1 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {quoted.avatarUrl ? (
              <img
                src={quoted.avatarUrl}
                alt={author}
                className="h-4 w-4 shrink-0 rounded object-cover"
              />
            ) : (
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[9px] font-bold text-[var(--sl-text-primary)]">
                {initialsFrom(author)}
              </span>
            )}
            <span className="truncate font-bold text-[var(--sl-text-primary)]">{author}</span>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              title={collapsed ? "Expand quote" : "Collapse quote"}
              onClick={() => setCollapsed((v) => !v)}
              className="rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              title="Dismiss quote"
              onClick={() => {
                dismissUnfurlKey(dismissKey);
                setDismissed(true);
              }}
              className="rounded p-0.5 text-[var(--sl-text-muted)] opacity-60 transition-opacity hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] group-hover/quote:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="mt-1 line-clamp-4 text-[var(--sl-text-secondary)]">
            <SlackMessageText text={quoted.text} />
          </div>
        )}

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--sl-text-muted)]">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <Hash className="h-3 w-3 shrink-0" />
            <span className="truncate">Posted in {channelLabel}</span>
            <span>·</span>
            <span className="shrink-0">
              {formatSlackDate(quoted.ts)} at {formatSlackTs(quoted.ts)}
            </span>
          </span>
          <button
            type="button"
            onClick={() =>
              void openSearchHit(permalink.channelId, permalink.ts, permalink.threadTs)
            }
            className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[var(--sl-link)] hover:underline"
          >
            View message
            <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
