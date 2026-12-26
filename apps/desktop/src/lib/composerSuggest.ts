import type { FormatAction } from "./composerFormat";

export type SuggestKind = "mention" | "channel" | "emoji" | "slash";

export interface SuggestTrigger {
  kind: SuggestKind;
  query: string;
  start: number;
  end: number;
}

export interface SlashCommandDef {
  command: string;
  usage: string;
  description: string;
  insert: string;
}

export const SLASH_COMMANDS: ReadonlyArray<SlashCommandDef> = [
  { command: "/shrug", usage: "/shrug [text]", description: "Append ¯\\_(ツ)_/¯ to your message", insert: "¯\\_(ツ)_/¯ " },
  { command: "/me", usage: "/me [action]", description: "Display italicized action text", insert: "_" },
  { command: "/remind", usage: "/remind [@user|#channel] [what] [when]", description: "Set a reminder", insert: "/remind " },
  { command: "/status", usage: "/status [:emoji:] [text]", description: "Set or clear your status", insert: "/status " },
  { command: "/topic", usage: "/topic [text]", description: "Set the channel topic", insert: "/topic " },
  { command: "/invite", usage: "/invite @user", description: "Invite someone to this channel", insert: "/invite @" },
  { command: "/mute", usage: "/mute", description: "Mute this channel", insert: "/mute" },
  { command: "/leave", usage: "/leave", description: "Leave this channel", insert: "/leave" },
];

const BOUNDARY_RE = /(?:^|[\s([{"'])$/;

/**
 * Inspects text before the caret to detect an active Slack autocomplete trigger:
 * `@user`, `#channel`, `:emoji` (min 2 chars), or `/command` at start of message.
 */
export function detectSuggestTrigger(text: string, cursor: number): SuggestTrigger | null {
  const safeCursor = Math.max(0, Math.min(cursor, text.length));
  const before = text.slice(0, safeCursor);

  if (before.startsWith("/") && !/\s/.test(before)) {
    return { kind: "slash", query: before.slice(1).toLowerCase(), start: 0, end: safeCursor };
  }

  const emojiMatch = before.match(/(?:^|[\s([{"']):([a-z0-9_+-]{2,})$/i);
  if (emojiMatch) {
    const token = `:${emojiMatch[1]}`;
    return {
      kind: "emoji",
      query: emojiMatch[1].toLowerCase(),
      start: safeCursor - token.length,
      end: safeCursor,
    };
  }

  const mentionMatch = before.match(/@([^\s@]*)$/);
  if (mentionMatch) {
    const start = safeCursor - mentionMatch[0].length;
    if (start === 0 || BOUNDARY_RE.test(before.slice(0, start))) {
      return {
        kind: "mention",
        query: mentionMatch[1].toLowerCase(),
        start,
        end: safeCursor,
      };
    }
  }

  const channelMatch = before.match(/#([a-z0-9_-]*)$/i);
  if (channelMatch) {
    const start = safeCursor - channelMatch[0].length;
    if (start === 0 || BOUNDARY_RE.test(before.slice(0, start))) {
      return {
        kind: "channel",
        query: channelMatch[1].toLowerCase(),
        start,
        end: safeCursor,
      };
    }
  }

  return null;
}

export function applySuggestion(
  text: string,
  trigger: SuggestTrigger,
  replacement: string,
): { next: string; cursor: number } {
  const next = `${text.slice(0, trigger.start)}${replacement}${text.slice(trigger.end)}`;
  return { next, cursor: trigger.start + replacement.length };
}

export function matchComposerShortcut(e: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey?: boolean;
}): FormatAction | null {
  const mod = e.metaKey || e.ctrlKey;
  if (!mod || e.altKey) return null;
  const k = e.key.toLowerCase();

  if (!e.shiftKey) {
    if (k === "b") return "bold";
    if (k === "i") return "italic";
    return null;
  }

  switch (k) {
    case "x":
      return "strike";
    case "c":
      return "code";
    case "u":
      return "link";
    case "7":
      return "ordered";
    case "8":
      return "bullet";
    case "9":
      return "quote";
    default:
      return null;
  }
}
