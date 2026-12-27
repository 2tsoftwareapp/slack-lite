import { formatQuickPoll, parseSlashPollArgs } from "@/features/messages/quickPoll";
import { tauriApi } from "@/services/tauri";
import type { AppStore } from "@/stores/slices/types";
import {
  extractMentionUserIds,
  parseDndMinutes,
  parseRemindArgs,
  parseSlashCommand,
  parseStatusArgs,
} from "./parsers";

export type SlashExecutionOutcome =
  { kind: "not_slash" } | { kind: "transform"; text: string } | { kind: "handled" };

export interface SlashCommandDef {
  command: string;
  usage: string;
  description: string;
  insert: string;
}

export interface SlashCommandContext {
  workspaceId: string;
  channelId: string;
  store: AppStore;
  patchChannel: (patch: { topic?: string | null; purpose?: string | null }) => void;
}

export interface SlashCommandSpec extends SlashCommandDef {
  aliases?: readonly string[];
  execute: (
    args: string,
    ctx: SlashCommandContext,
  ) => Promise<SlashExecutionOutcome> | SlashExecutionOutcome;
}

const handled = (): SlashExecutionOutcome => ({ kind: "handled" });
const transform = (text: string): SlashExecutionOutcome => ({ kind: "transform", text });

/**
 * Single source of truth for built-in Slack slash commands:
 * drives both composer `/` autocomplete metadata and live execution dispatch.
 */
export const SLASH_COMMAND_REGISTRY: ReadonlyArray<SlashCommandSpec> = [
  {
    command: "/poll",
    usage: '/poll "Question?" "Opt 1" "Opt 2"',
    description: "Create a reaction-backed quick poll",
    insert: "/poll ",
    execute: (args) => {
      const poll = parseSlashPollArgs(args);
      if (!poll) {
        throw {
          code: "internal_error",
          message: 'Use format: /poll "Question?" "Option 1" "Option 2"',
        };
      }
      return transform(formatQuickPoll(poll.question, poll.options));
    },
  },
  {
    command: "/giphy",
    usage: "/giphy [search]",
    description: "Preview and shuffle a GIF before sending",
    insert: "/giphy ",
    execute: () => handled(),
  },
  {
    command: "/shrug",
    usage: "/shrug [text]",
    description: "Append ¯\\_(ツ)_/¯ to your message",
    insert: "/shrug ",
    execute: (args) => transform(args ? `${args} ¯\\_(ツ)_/¯` : "¯\\_(ツ)_/¯"),
  },
  {
    command: "/me",
    usage: "/me [action]",
    description: "Display italicized action text",
    insert: "/me ",
    execute: (args) => (args ? transform(`_${args}_`) : handled()),
  },
  {
    command: "/status",
    usage: "/status [:emoji:] [text]",
    description: "Set or clear your status",
    insert: "/status ",
    execute: async (args, { workspaceId }) => {
      const { emoji, text } = parseStatusArgs(args);
      await tauriApi.setUserStatus(workspaceId, text, emoji, 0);
      return handled();
    },
  },
  {
    command: "/dnd",
    usage: "/dnd [30m|1h|off]",
    description: "Pause or resume notifications",
    insert: "/dnd ",
    execute: async (args, { workspaceId }) => {
      await tauriApi.setUserDnd(workspaceId, parseDndMinutes(args));
      return handled();
    },
  },
  {
    command: "/remind",
    usage: "/remind [what] [in 20m]",
    description: "Set a Slack reminder",
    insert: "/remind ",
    execute: async (args, { workspaceId }) => {
      const rem = parseRemindArgs(args);
      if (!rem) {
        throw {
          code: "internal_error",
          message: "Use format: /remind <what> in 20 minutes (or at 5pm / tomorrow)",
        };
      }
      await tauriApi.addReminder(workspaceId, rem.text, rem.time);
      return handled();
    },
  },
  {
    command: "/topic",
    usage: "/topic [text]",
    description: "Set the channel topic",
    insert: "/topic ",
    execute: async (args, { workspaceId, channelId, patchChannel }) => {
      const updated = await tauriApi.setChannelTopic(workspaceId, channelId, args);
      patchChannel({ topic: updated || null });
      return handled();
    },
  },
  {
    command: "/purpose",
    usage: "/purpose [text]",
    description: "Set the channel description",
    insert: "/purpose ",
    execute: async (args, { workspaceId, channelId, patchChannel }) => {
      const updated = await tauriApi.setChannelPurpose(workspaceId, channelId, args);
      patchChannel({ purpose: updated || null });
      return handled();
    },
  },
  {
    command: "/invite",
    usage: "/invite @user",
    description: "Invite someone to this channel",
    insert: "/invite @",
    execute: async (args, { workspaceId, channelId }) => {
      const userIds = extractMentionUserIds(args);
      if (userIds.length > 0) await tauriApi.inviteChannelMembers(workspaceId, channelId, userIds);
      return handled();
    },
  },
  {
    command: "/kick",
    aliases: ["/remove"],
    usage: "/kick @user",
    description: "Remove someone from this channel",
    insert: "/kick @",
    execute: async (args, { workspaceId, channelId }) => {
      const [first] = extractMentionUserIds(args);
      if (first) await tauriApi.kickChannelMember(workspaceId, channelId, first);
      return handled();
    },
  },
  {
    command: "/mute",
    usage: "/mute",
    description: "Mute or unmute this channel",
    insert: "/mute",
    execute: (_args, { channelId, store }) => {
      store.toggleMuteChannel(channelId);
      return handled();
    },
  },
  {
    command: "/leave",
    usage: "/leave",
    description: "Leave this channel",
    insert: "/leave",
    execute: async (_args, { channelId, store }) => {
      const conv = store.conversations.find((c) => c.id === channelId);
      const isDm = conv?.conversationType === "im" || conv?.conversationType === "mpim";
      await store.leaveChannel(channelId, isDm);
      return handled();
    },
  },
  {
    command: "/away",
    usage: "/away",
    description: "Set yourself as away",
    insert: "/away",
    execute: async (_args, { workspaceId }) => {
      await tauriApi.setUserPresence(workspaceId, "away");
      return handled();
    },
  },
  {
    command: "/active",
    usage: "/active",
    description: "Set yourself as active",
    insert: "/active",
    execute: async (_args, { workspaceId }) => {
      await tauriApi.setUserPresence(workspaceId, "auto");
      return handled();
    },
  },
];

/** Autocomplete metadata list derived from the registry (single source of truth). */
export const SLASH_COMMANDS: ReadonlyArray<SlashCommandDef> = SLASH_COMMAND_REGISTRY;

/** Fast O(1) lookup table indexing primary commands and aliases. */
const COMMAND_INDEX = new Map<string, SlashCommandSpec>();
for (const spec of SLASH_COMMAND_REGISTRY) {
  COMMAND_INDEX.set(spec.command, spec);
  for (const alias of spec.aliases ?? []) COMMAND_INDEX.set(alias, spec);
}

/** Resolves a built-in slash command spec by primary name or alias. */
export function findSlashCommand(command: string): SlashCommandSpec | undefined {
  return COMMAND_INDEX.get(command.toLowerCase());
}

/** Executes built-in or workspace-installed slash commands via the declarative registry. */
export async function executeLiveSlashCommand(
  rawText: string,
  workspaceId: string,
  channelId: string,
  store: AppStore,
  patchChannel: (patch: { topic?: string | null; purpose?: string | null }) => void,
): Promise<SlashExecutionOutcome> {
  const parsed = parseSlashCommand(rawText);
  if (!parsed) return { kind: "not_slash" };

  const spec = findSlashCommand(parsed.command);
  if (spec) {
    return spec.execute(parsed.args, { workspaceId, channelId, store, patchChannel });
  }

  await tauriApi.executeSlashCommand(workspaceId, channelId, parsed.command, parsed.args);
  return handled();
}
