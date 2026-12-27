import { Loader2 } from "lucide-react";
import type { AsyncState } from "@/lib/asyncState";
import type { SearchHit, SearchScope } from "@/lib/searchHits";
import type { Conversation } from "@/types";
import { getMessageSearchState } from "./messageSearchState";
import { SearchResultCard } from "./SearchResultCard";

interface MessageSearchResultsProps {
  hits: SearchHit[];
  localStatus: AsyncState["status"];
  liveStatus: AsyncState["status"];
  scope: SearchScope;
  tokens: string[];
  channelsById: Map<string, Conversation>;
  onOpen: (channelId: string, ts: string, threadTs?: string | null) => Promise<void>;
}

export function MessageSearchResults({
  hits,
  localStatus,
  liveStatus,
  scope,
  tokens,
  channelsById,
  onOpen,
}: MessageSearchResultsProps) {
  const state = getMessageSearchState(localStatus, liveStatus, hits.length);

  if (state === "error") return null;
  if (state === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Searching {localStatus === "loading" ? "local FTS5 index" : "official Slack"}...
      </div>
    );
  }
  if (state === "empty") {
    return (
      <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
        No matching messages{scope !== "all" ? ` in ${scope}` : ""}.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      {hits.map((hit) => {
        const { channelId, ts, threadTs } = hit.message;
        const channel = channelsById.get(channelId) ?? null;
        return (
          <SearchResultCard
            key={`${channelId}-${ts}`}
            hit={hit}
            tokens={tokens}
            channel={channel}
            onOpen={channel ? () => void onOpen(channelId, ts, threadTs) : null}
          />
        );
      })}
    </div>
  );
}
