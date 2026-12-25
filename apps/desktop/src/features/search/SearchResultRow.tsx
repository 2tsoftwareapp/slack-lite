import { useEffect, useRef } from "react";
import { Archive, Cloud, Database } from "lucide-react";
import { cn } from "@/components/ui";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import { highlightSegments, type SearchHit } from "@/lib/searchHits";

interface SearchResultRowProps {
  hit: SearchHit;
  tokens: string[];
  channelLabel: string | null;
  active: boolean;
  onOpen: (() => void) | null;
}

const SOURCE_LABEL = { slack: "Slack", local: "Local", both: "Slack + Local" } as const;

function toPlainSnippet(text: string): string {
  return text
    .replace(/[\ue000\ue001]/g, "")
    .replace(/<([^|>]+)\|([^>]+)>/g, "$2")
    .replace(/<(https?:[^>]+)>/g, "$1")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

export function SearchResultRow({
  hit,
  tokens,
  channelLabel,
  active,
  onOpen,
}: SearchResultRowProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const { message, source, archived } = hit;
  const SourceIcon = source === "local" ? Database : Cloud;
  const segments = highlightSegments(toPlainSnippet(message.text), tokens);

  return (
    <button
      ref={ref}
      type="button"
      disabled={!onOpen}
      onClick={onOpen ?? undefined}
      title={onOpen ? "Open conversation" : "You are not a member of this conversation"}
      className={cn(
        "block w-full rounded-lg border bg-[var(--sl-canvas-bg)] p-3 text-left text-xs transition-colors enabled:hover:border-[var(--sl-link)] disabled:cursor-default",
        active ? "border-[var(--sl-link)]" : "border-[var(--sl-canvas-border)]",
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-[var(--sl-text-muted)]">
        <span className="truncate font-semibold text-[var(--sl-text-primary)]">
          {message.userName || message.userId || "Unknown"}
          {channelLabel && (
            <span className="ml-1.5 font-normal text-[var(--sl-text-muted)]">{channelLabel}</span>
          )}
        </span>
        <span className="shrink-0 font-mono text-[10px]">
          {formatSlackDate(message.ts)} {formatSlackTs(message.ts)}
        </span>
      </div>
      <p className="line-clamp-4 break-words whitespace-pre-wrap text-[var(--sl-text-secondary)]">
        {segments.map((seg, i) =>
          seg.match ? (
            <mark
              key={i}
              className="rounded bg-[var(--sl-badge-bg)] px-0.5 text-[var(--sl-text-primary)]"
            >
              {seg.text}
            </mark>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </p>
      <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[var(--sl-text-muted)]">
        <span className="inline-flex items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5">
          <SourceIcon className="h-2.5 w-2.5" />
          {SOURCE_LABEL[source]}
        </span>
        {archived && (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[var(--sl-presence-warn)]">
            <Archive className="h-2.5 w-2.5" />
            Older than 90 days
          </span>
        )}
      </div>
    </button>
  );
}
