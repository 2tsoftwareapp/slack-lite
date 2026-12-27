import { formatConversationName } from "@/features/channels/formatConversationName";
import { type SearchHit, snippetAround, toPlainSnippet } from "@/lib/searchHits";
import type { Conversation } from "@/types";
import { HighlightedText } from "./HighlightedText";
import { KIND_META } from "./searchKinds";

export function SearchMessageSuggestion({
  hit: { message, kind },
  channel,
  tokens,
}: {
  hit: SearchHit;
  channel: Conversation | undefined;
  tokens: string[];
}) {
  const meta = KIND_META[kind];
  return (
    <>
      <span
        title={`${meta.label}: ${meta.description}`}
        className="h-2.5 w-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: meta.color }}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[11px] text-[var(--sl-text-muted)]">
          <span className="truncate font-semibold text-[var(--sl-text-primary)]">
            {message.userName || message.userId || "Unknown"}
          </span>
          {channel && <span className="truncate">· {formatConversationName(channel)}</span>}
          <span
            className="ml-auto shrink-0 rounded px-1.5 py-0.2 text-[10px] font-semibold"
            style={{ color: meta.color }}
          >
            {meta.label}
          </span>
        </span>
        <span className="block truncate text-xs text-[var(--sl-text-secondary)]">
          <HighlightedText
            text={snippetAround(toPlainSnippet(message.text), tokens)}
            tokens={tokens}
          />
        </span>
      </span>
    </>
  );
}
