import type { CustomEmojiEntry } from "@/types";
import { invokeRust } from "./invoke";

export const customEmojiApi = {
  listCustomEmojiEntries: (workspaceId: string) =>
    invokeRust<CustomEmojiEntry[]>("list_custom_emoji_entries", { workspaceId }),

  addCustomEmoji: (
    workspaceId: string,
    name: string,
    fileName: string,
    mimeType: string,
    bytes: number[],
  ) =>
    invokeRust<void>("add_custom_emoji", {
      workspaceId,
      name,
      fileName,
      mimeType,
      bytes,
    }),

  addCustomEmojiAlias: (workspaceId: string, name: string, aliasFor: string) =>
    invokeRust<void>("add_custom_emoji_alias", { workspaceId, name, aliasFor }),

  removeCustomEmoji: (workspaceId: string, name: string) =>
    invokeRust<void>("remove_custom_emoji", { workspaceId, name }),

  listCustomEmojis: (workspaceId: string) =>
    invokeRust<Record<string, string>>("list_custom_emojis", { workspaceId }, { silent: true }),
};
