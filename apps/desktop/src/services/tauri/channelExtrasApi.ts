import type { ChannelBookmark, ChannelPin, Conversation, WorkspaceUser } from "@/types";
import { invokeRust } from "./invoke";

export const channelExtrasApi = {
  listPins: (workspaceId: string, channelId: string) =>
    invokeRust<ChannelPin[]>("list_pins", { workspaceId, channelId }),

  addPin: (workspaceId: string, channelId: string, ts: string) =>
    invokeRust<void>("add_pin", { workspaceId, channelId, ts }),

  removePin: (workspaceId: string, channelId: string, ts: string) =>
    invokeRust<void>("remove_pin", { workspaceId, channelId, ts }),

  listBookmarks: (workspaceId: string, channelId: string) =>
    invokeRust<ChannelBookmark[]>("list_bookmarks", { workspaceId, channelId }),

  addBookmark: (
    workspaceId: string,
    channelId: string,
    title: string,
    link: string,
    emoji?: string | null,
  ) =>
    invokeRust<ChannelBookmark>("add_bookmark", {
      workspaceId,
      channelId,
      title,
      link,
      emoji: emoji?.trim() || null,
    }),

  editBookmark: (
    workspaceId: string,
    channelId: string,
    bookmarkId: string,
    title: string,
    link: string,
    emoji?: string | null,
  ) =>
    invokeRust<ChannelBookmark>("edit_bookmark", {
      workspaceId,
      channelId,
      bookmarkId,
      title,
      link,
      emoji: emoji ?? null,
    }),

  removeBookmark: (workspaceId: string, channelId: string, bookmarkId: string) =>
    invokeRust<void>("remove_bookmark", { workspaceId, channelId, bookmarkId }),

  setChannelTopic: (workspaceId: string, channelId: string, topic: string) =>
    invokeRust<string>("set_channel_topic", { workspaceId, channelId, topic }),

  setChannelPurpose: (workspaceId: string, channelId: string, purpose: string) =>
    invokeRust<string>("set_channel_purpose", { workspaceId, channelId, purpose }),

  createChannel: (workspaceId: string, name: string, isPrivate: boolean, description?: string) =>
    invokeRust<Conversation>("create_channel", {
      workspaceId,
      name,
      isPrivate,
      description: description?.trim() || null,
    }),

  renameChannel: (workspaceId: string, channelId: string, newName: string) =>
    invokeRust<Conversation>("rename_channel", { workspaceId, channelId, newName }),

  convertChannelToPrivate: (workspaceId: string, channelId: string) =>
    invokeRust<void>("convert_channel_to_private", { workspaceId, channelId }),

  convertChannelToPublic: (workspaceId: string, channelId: string) =>
    invokeRust<void>("convert_channel_to_public", { workspaceId, channelId }),

  archiveChannel: (workspaceId: string, channelId: string) =>
    invokeRust<void>("archive_channel", { workspaceId, channelId }),

  unarchiveChannel: (workspaceId: string, channelId: string) =>
    invokeRust<void>("unarchive_channel", { workspaceId, channelId }),

  listChannelMembers: (workspaceId: string, channelId: string) =>
    invokeRust<WorkspaceUser[]>("list_channel_members", { workspaceId, channelId }),

  inviteChannelMembers: (workspaceId: string, channelId: string, userIds: string[]) =>
    invokeRust<void>("invite_channel_members", { workspaceId, channelId, userIds }),

  kickChannelMember: (workspaceId: string, channelId: string, userId: string) =>
    invokeRust<void>("kick_channel_member", { workspaceId, channelId, userId }),
};
