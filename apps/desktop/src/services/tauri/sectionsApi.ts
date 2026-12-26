import type {
  Message,
  ReminderItem,
  ScheduledMessageItem,
  SidebarSectionInfo,
  SlackConnectInvite,
  UserGroup,
} from "@/types";
import { invokeRust } from "./invoke";

/** Custom sidebar section CRUD & drag-and-drop channel placement synced with Slack. */
export const sectionsApi = {
  listSidebarSections: (workspaceId: string) =>
    invokeRust<SidebarSectionInfo[]>("list_sidebar_sections", { workspaceId }, { silent: true }),

  createSidebarSection: (workspaceId: string, name: string) =>
    invokeRust<SidebarSectionInfo>("create_sidebar_section", { workspaceId, name }),

  renameSidebarSection: (
    workspaceId: string,
    sectionId: string,
    oldName: string,
    newName: string,
  ) =>
    invokeRust<SidebarSectionInfo>("rename_sidebar_section", {
      workspaceId,
      sectionId,
      oldName,
      newName,
    }),

  deleteSidebarSection: (workspaceId: string, sectionId: string, sectionName: string) =>
    invokeRust<void>("delete_sidebar_section", { workspaceId, sectionId, sectionName }),

  moveChannelToSection: (
    workspaceId: string,
    channelId: string,
    targetSectionId: string | null,
    targetSectionName: string | null,
  ) =>
    invokeRust<void>("move_channel_to_section", {
      workspaceId,
      channelId,
      targetSectionId,
      targetSectionName,
    }),

  markChannelUnread: (
    workspaceId: string,
    channelId: string,
    messageTs: string,
    previousTs: string | null,
  ) =>
    invokeRust<void>("mark_channel_unread", {
      workspaceId,
      channelId,
      messageTs,
      previousTs,
    }),

  listConnectInvites: (workspaceId: string) =>
    invokeRust<SlackConnectInvite[]>("list_connect_invites", { workspaceId }, { silent: true }),

  inviteExternalToChannel: (
    workspaceId: string,
    channelId: string,
    email: string,
    externalLimited = true,
  ) =>
    invokeRust<string>("invite_external_to_channel", {
      workspaceId,
      channelId,
      email,
      externalLimited,
    }),

  acceptConnectInvite: (
    workspaceId: string,
    inviteId: string,
    channelName: string,
    isPrivate = false,
  ) =>
    invokeRust<void>("accept_connect_invite", {
      workspaceId,
      inviteId,
      channelName,
      isPrivate,
    }),

  declineConnectInvite: (workspaceId: string, inviteId: string) =>
    invokeRust<void>("decline_connect_invite", { workspaceId, inviteId }),

  listUserGroups: (workspaceId: string) =>
    invokeRust<UserGroup[]>("list_user_groups", { workspaceId }, { silent: true }),

  setUserStatus: (
    workspaceId: string,
    statusText: string,
    statusEmoji: string,
    statusExpiration = 0,
  ) =>
    invokeRust<void>("set_user_status", {
      workspaceId,
      statusText,
      statusEmoji,
      statusExpiration,
    }),

  setUserDnd: (workspaceId: string, numMinutes: number) =>
    invokeRust<void>("set_user_dnd", { workspaceId, numMinutes }),

  addReminder: (workspaceId: string, text: string, time: string) =>
    invokeRust<string>("add_reminder", { workspaceId, text, time }),

  listReminders: (workspaceId: string) =>
    invokeRust<ReminderItem[]>("list_reminders", { workspaceId }, { silent: true }),

  completeReminder: (workspaceId: string, reminderId: string) =>
    invokeRust<void>("complete_reminder", { workspaceId, reminderId }),

  deleteReminder: (workspaceId: string, reminderId: string) =>
    invokeRust<void>("delete_reminder", { workspaceId, reminderId }),

  snoozeReminder: (workspaceId: string, reminderId: string, text: string, newTime: string) =>
    invokeRust<string>("snooze_reminder", { workspaceId, reminderId, text, newTime }),

  executeSlashCommand: (
    workspaceId: string,
    channelId: string,
    command: string,
    text: string,
  ) =>
    invokeRust<void>("execute_slash_command", { workspaceId, channelId, command, text }),

  listScheduledMessages: (workspaceId: string) =>
    invokeRust<ScheduledMessageItem[]>("list_scheduled_messages", { workspaceId }),

  deleteScheduledMessage: (
    workspaceId: string,
    channelId: string,
    scheduledMessageId: string,
  ) =>
    invokeRust<void>("delete_scheduled_message", {
      workspaceId,
      channelId,
      scheduledMessageId,
    }),

  rescheduleMessage: (
    workspaceId: string,
    channelId: string,
    scheduledMessageId: string,
    text: string,
    postAt: number,
  ) =>
    invokeRust<ScheduledMessageItem>("reschedule_message", {
      workspaceId,
      channelId,
      scheduledMessageId,
      text,
      postAt,
    }),

  sendScheduledNow: (
    workspaceId: string,
    channelId: string,
    scheduledMessageId: string,
    text: string,
  ) =>
    invokeRust<void>("send_scheduled_now", {
      workspaceId,
      channelId,
      scheduledMessageId,
      text,
    }),

  listSentMessages: (workspaceId: string, userId: string, limit = 100) =>
    invokeRust<Message[]>("list_sent_messages", { workspaceId, userId, limit }, { silent: true }),

  readLocalFileForUpload: (path: string) =>
    invokeRust<{ name: string; bytes: number[] }>(
      "read_local_file_for_upload",
      { path },
      { silent: true },
    ),
};
