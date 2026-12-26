import { tauriApi } from "@/services/tauri";
import type { AppStore } from "@/stores/slices/types";

export interface ParsedSlashCommand {
  command: string;
  args: string;
}

export type SlashExecutionOutcome =
  | { kind: "not_slash" }
  | { kind: "transform"; text: string }
  | { kind: "handled" };

/** Parses a leading `/command [args]` string (returns null for normal messages). */
export function parseSlashCommand(raw: string): ParsedSlashCommand | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\/[a-z][a-z0-9_-]*)(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  return { command: match[1].toLowerCase(), args: (match[2] ?? "").trim() };
}

/** Extracts `<@U123|name>` or raw `U123` user IDs from slash command arguments. */
export function extractMentionUserIds(args: string): string[] {
  const ids = new Set<string>();
  for (const m of args.matchAll(/<@([A-Z0-9]+)(?:\|[^>]+)?>/gi)) {
    ids.add(m[1].toUpperCase());
  }
  return Array.from(ids);
}

/** Parses `/dnd` duration arguments (`30m`, `2h`, `off`, `end`, `45`) into minutes. */
export function parseDndMinutes(args: string): number {
  const lower = args.trim().toLowerCase();
  if (!lower) return 30;
  if (lower === "off" || lower === "end" || lower === "resume" || lower === "0") return 0;
  const hm = lower.match(/^(\d+)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)?$/);
  if (!hm) return 30;
  const n = Number(hm[1]);
  const unit = hm[2] ?? "m";
  return unit.startsWith("h") ? n * 60 : n;
}

/** Parses `/status [:emoji:] [text]` into `{ emoji, text }` (`clear` empties both). */
export function parseStatusArgs(args: string): { emoji: string; text: string } {
  const trimmed = args.trim();
  if (!trimmed || trimmed.toLowerCase() === "clear") return { emoji: "", text: "" };
  const emojiMatch = trimmed.match(/^(:[a-z0-9_+-]+:)\s*([\s\S]*)$/i);
  if (emojiMatch) return { emoji: emojiMatch[1], text: emojiMatch[2].trim() };
  return { emoji: ":speech_balloon:", text: trimmed };
}

/** Splits `/remind [me] <what> <in ... | at ... | tomorrow ...>` into `{ text, time }`. */
export function parseRemindArgs(args: string): { text: string; time: string } | null {
  const cleaned = args.trim().replace(/^me\s+/i, "");
  const timeMatch = cleaned.match(/\s+(in\s+.+|at\s+.+|tomorrow(?:\s+.+)?|today(?:\s+.+)?)$/i);
  if (timeMatch && timeMatch.index !== undefined) {
    const text = cleaned.slice(0, timeMatch.index).trim();
    const time = timeMatch[1].trim();
    if (text && time) return { text, time };
  }
  return null;
}

/**
 * Executes built-in and workspace slash commands against official Slack APIs.
 * Returns `{ kind: "transform", text }` when the command rewrites the outgoing message,
 * `{ kind: "handled" }` when executed directly without posting a chat message,
 * or `{ kind: "not_slash" }` for regular messages.
 */
export async function executeLiveSlashCommand(
  rawText: string,
  workspaceId: string,
  channelId: string,
  store: AppStore,
  patchChannel: (patch: { topic?: string | null; purpose?: string | null }) => void,
): Promise<SlashExecutionOutcome> {
  const parsed = parseSlashCommand(rawText);
  if (!parsed) return { kind: "not_slash" };

  const { command, args } = parsed;

  if (command === "/shrug") {
    return { kind: "transform", text: args ? `${args} ¯\\_(ツ)_/¯` : "¯\\_(ツ)_/¯" };
  }
  if (command === "/me" && args) {
    return { kind: "transform", text: `_${args}_` };
  }

  switch (command) {
    case "/topic": {
      const updated = await tauriApi.setChannelTopic(workspaceId, channelId, args);
      patchChannel({ topic: updated || null });
      return { kind: "handled" };
    }
    case "/purpose": {
      const updated = await tauriApi.setChannelPurpose(workspaceId, channelId, args);
      patchChannel({ purpose: updated || null });
      return { kind: "handled" };
    }
    case "/invite": {
      const userIds = extractMentionUserIds(args);
      if (userIds.length > 0) {
        await tauriApi.inviteChannelMembers(workspaceId, channelId, userIds);
      }
      return { kind: "handled" };
    }
    case "/kick":
    case "/remove": {
      const userIds = extractMentionUserIds(args);
      if (userIds[0]) {
        await tauriApi.kickChannelMember(workspaceId, channelId, userIds[0]);
      }
      return { kind: "handled" };
    }
    case "/mute":
      store.toggleMuteChannel(channelId);
      return { kind: "handled" };
    case "/leave": {
      const conv = store.conversations.find((c) => c.id === channelId);
      const isDm = conv?.conversationType === "im" || conv?.conversationType === "mpim";
      await store.leaveChannel(channelId, isDm);
      return { kind: "handled" };
    }
    case "/status": {
      const { emoji, text } = parseStatusArgs(args);
      await tauriApi.setUserStatus(workspaceId, text, emoji, 0);
      return { kind: "handled" };
    }
    case "/dnd": {
      await tauriApi.setUserDnd(workspaceId, parseDndMinutes(args));
      return { kind: "handled" };
    }
    case "/away":
      await tauriApi.setUserPresence(workspaceId, "away");
      return { kind: "handled" };
    case "/active":
      await tauriApi.setUserPresence(workspaceId, "auto");
      return { kind: "handled" };
    case "/remind": {
      const rem = parseRemindArgs(args);
      if (!rem) {
        throw {
          code: "internal_error",
          message: "Use format: /remind <what> in 20 minutes (or at 5pm / tomorrow)",
        };
      }
      await tauriApi.addReminder(workspaceId, rem.text, rem.time);
      return { kind: "handled" };
    }
    default:
      await tauriApi.executeSlashCommand(workspaceId, channelId, command, args);
      return { kind: "handled" };
  }
}
