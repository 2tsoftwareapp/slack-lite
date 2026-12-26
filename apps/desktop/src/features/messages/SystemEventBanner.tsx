import { Archive, Info, Pencil, Pin, Tag, UserMinus, UserPlus } from "lucide-react";
import { formatSlackDate, formatSlackTs } from "@/components/ui";
import type { Message } from "@/types";
import { SlackMessageText } from "./SlackMessageText";
import type { SystemEventKind } from "./systemEvent";

const ICONS = {
  join: UserPlus,
  leave: UserMinus,
  topic: Tag,
  purpose: Info,
  pin: Pin,
  rename: Pencil,
  archive: Archive,
} as const;

interface SystemEventBannerProps {
  message: Message;
  kind: SystemEventKind;
  highlightTokens?: string[];
}

/** Compact inline system event banner for channel join/leave/topic/purpose/pin/rename events. */
export function SystemEventBanner({ message, kind, highlightTokens }: SystemEventBannerProps) {
  const Icon = ICONS[kind];
  const fullTimestamp = `${formatSlackDate(message.ts)} at ${formatSlackTs(message.ts)}`;

  return (
    <div
      data-ts={message.ts}
      data-system-event-banner={kind}
      className="my-1 flex items-center gap-2 px-5 py-1 text-xs text-[var(--sl-text-muted)]"
    >
      <div className="flex h-6 w-9 shrink-0 items-center justify-center">
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--sl-badge-bg)] text-[var(--sl-text-muted)]">
          <Icon className="h-3 w-3" />
        </span>
      </div>
      <div className="min-w-0 flex-1 italic">
        <SlackMessageText text={message.text} highlightTokens={highlightTokens} />
      </div>
      <time title={fullTimestamp} className="shrink-0 font-mono text-[10px] opacity-75">
        {formatSlackTs(message.ts)}
      </time>
    </div>
  );
}
