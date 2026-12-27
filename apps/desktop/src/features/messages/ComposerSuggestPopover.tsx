import { AtSign, Hash, Lock, Slash } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { SLASH_COMMANDS, type SuggestTrigger } from "@/lib/composerSuggest";
import { searchSlackEmojis } from "@/lib/slackEmoji";
import type { Conversation, UserGroup, WorkspaceUser } from "@/types";

export interface SuggestItem {
  id: string;
  label: string;
  sublabel?: string;
  replacement: string;
  emoji?: string;
  iconUrl?: string | null;
  isPrivate?: boolean;
  isBroadcast?: boolean;
}

const BROADCASTS: ReadonlyArray<SuggestItem> = [
  {
    id: "here",
    label: "@here",
    sublabel: "Notify active members",
    replacement: "<!here> ",
    isBroadcast: true,
  },
  {
    id: "channel",
    label: "@channel",
    sublabel: "Notify everyone here",
    replacement: "<!channel> ",
    isBroadcast: true,
  },
  {
    id: "everyone",
    label: "@everyone",
    sublabel: "Notify workspace",
    replacement: "<!everyone> ",
    isBroadcast: true,
  },
];

export function buildSuggestItems(
  trigger: SuggestTrigger,
  users: WorkspaceUser[],
  conversations: Conversation[],
  customEmojis: Record<string, string> | null,
  userGroups: UserGroup[] = [],
): SuggestItem[] {
  const q = trigger.query;

  if (trigger.kind === "mention") {
    const broadcasts = BROADCASTS.filter((b) => !q || b.id.includes(q));
    const groupItems: SuggestItem[] = userGroups
      .filter((g) => !q || g.handle.toLowerCase().includes(q) || g.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((g) => ({
        id: `ug:${g.id}`,
        label: `@${g.handle}`,
        sublabel: `${g.name} · ${g.userCount} members`,
        replacement: `<!subteam^${g.id}|@${g.handle}> `,
        isBroadcast: true,
      }));
    const userItems: SuggestItem[] = users
      .filter((u) => !u.isBot)
      .filter((u) => {
        if (!q) return true;
        return (
          (u.displayName ?? "").toLowerCase().includes(q) ||
          (u.realName ?? "").toLowerCase().includes(q) ||
          (u.username ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 8)
      .map((u) => {
        const name = u.displayName || u.realName || u.username || u.id;
        return {
          id: `u:${u.id}`,
          label: name,
          sublabel: u.username ? `@${u.username}` : undefined,
          replacement: `<@${u.id}|${name}> `,
          iconUrl: u.avatarUrl,
        };
      });
    return [...groupItems, ...broadcasts, ...userItems].slice(0, 10);
  }

  if (trigger.kind === "channel") {
    return conversations
      .filter(
        (c) => c.conversationType === "public_channel" || c.conversationType === "private_channel",
      )
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .slice(0, 10)
      .map((c) => ({
        id: `c:${c.id}`,
        label: c.name,
        sublabel: c.topic ?? undefined,
        replacement: `<#${c.id}|${c.name}> `,
        isPrivate: c.conversationType === "private_channel",
      }));
  }

  if (trigger.kind === "emoji") {
    const builtin: SuggestItem[] = searchSlackEmojis(q, 8).map((e) => ({
      id: `e:${e.id}`,
      label: `:${e.id}:`,
      sublabel: e.name,
      replacement: `:${e.id}: `,
      emoji: e.emoji,
    }));
    const custom: SuggestItem[] = customEmojis
      ? Object.entries(customEmojis)
          .filter(([name]) => name.toLowerCase().includes(q))
          .slice(0, 6)
          .map(([name, url]) => ({
            id: `ce:${name}`,
            label: `:${name}:`,
            sublabel: "custom",
            replacement: `:${name}: `,
            iconUrl: url,
          }))
      : [];
    return [...builtin, ...custom].slice(0, 12);
  }

  return SLASH_COMMANDS.filter((c) => !q || c.command.slice(1).includes(q))
    .slice(0, 8)
    .map((c) => ({
      id: `s:${c.command}`,
      label: c.usage,
      sublabel: c.description,
      replacement: c.insert,
    }));
}

interface ComposerSuggestPopoverProps {
  trigger: SuggestTrigger;
  items: SuggestItem[];
  activeIndex: number;
  onSelect: (item: SuggestItem) => void;
  onHover: (idx: number) => void;
}

export function ComposerSuggestPopover({
  trigger,
  items,
  activeIndex,
  onSelect,
  onHover,
}: ComposerSuggestPopoverProps) {
  if (items.length === 0) return null;

  return (
    <div className="absolute right-3 bottom-full left-3 z-50 mb-1.5 max-h-60 overflow-y-auto rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1 shadow-xl">
      <div className="flex items-center justify-between px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
        <span>
          {trigger.kind === "mention"
            ? "People, Groups & Broadcasts"
            : trigger.kind === "channel"
              ? "Channels"
              : trigger.kind === "emoji"
                ? "Emoji"
                : "Shortcuts & slash commands"}
        </span>
        <span>↑↓ · Enter / Tab</span>
      </div>

      {items.map((item, idx) => {
        const active = idx === activeIndex;
        return (
          <button
            key={item.id}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(item);
            }}
            onMouseEnter={() => onHover(idx)}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
              active
                ? "bg-[var(--sl-link)]/15 text-[var(--sl-text-primary)]"
                : "text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            }`}
          >
            {item.emoji ? (
              <span className="w-5 text-center text-sm">{item.emoji}</span>
            ) : item.iconUrl ? (
              <img src={item.iconUrl} alt="" className="h-4 w-4 shrink-0 rounded object-contain" />
            ) : trigger.kind === "channel" ? (
              item.isPrivate ? (
                <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
              ) : (
                <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
              )
            ) : trigger.kind === "slash" ? (
              <Slash className="h-3.5 w-3.5 shrink-0 text-[var(--sl-link)]" />
            ) : item.isBroadcast ? (
              <AtSign className="h-3.5 w-3.5 shrink-0 text-[var(--sl-presence-warn)]" />
            ) : (
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[9px] font-bold text-[var(--sl-text-primary)]">
                {initialsFrom(item.label)}
              </span>
            )}
            <span
              className={`truncate font-medium ${
                item.isBroadcast
                  ? "text-[var(--sl-presence-warn)]"
                  : "text-[var(--sl-text-primary)]"
              }`}
            >
              {item.label}
            </span>
            {item.sublabel && (
              <span className="ml-auto truncate pl-2 text-[11px] text-[var(--sl-text-muted)]">
                {item.sublabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
