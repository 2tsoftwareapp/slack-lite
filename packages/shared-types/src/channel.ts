import type { Message } from "./message";

export type ConversationType =
  | "public_channel"
  | "private_channel"
  | "im"
  | "mpim";

export interface Conversation {
  id: string;
  workspaceId: string;
  name: string;
  conversationType: ConversationType;
  topic: string | null;
  purpose: string | null;
  isArchived: boolean;
  isMember: boolean;
  numMembers: number | null;
  dmUserId: string | null;
  avatarUrl: string | null;
  isBot: boolean;
  lastMessageTs: string | null;
  sortOrder: number | null;
  hasUnreads: boolean;
  mentionCount: number;
  sectionName: string | null;
  isExtShared?: boolean;
}

export interface ChannelPin {
  channelId: string;
  message: Message;
  pinnedBy: string | null;
  created: number | null;
}

export interface ChannelBookmark {
  id: string;
  channelId: string;
  title: string;
  link: string;
  emoji: string | null;
  iconUrl: string | null;
  bookmarkType: string;
}

export interface SidebarSectionInfo {
  id: string;
  name: string;
  sectionType: string;
  channelIds: string[];
}

export interface SlackConnectInvite {
  id: string;
  channelId: string | null;
  channelName: string;
  direction: "incoming" | "outgoing";
  status: string;
  invitingTeamName: string | null;
  invitingUserName: string | null;
  recipientEmail: string | null;
  dateCreated: number | null;
}

export interface UserGroup {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  userCount: number;
  userIds: string[];
}

export interface UserDndInfo {
  dndEnabled: boolean;
  snoozeEnabled: boolean;
  snoozeEndtime: number | null;
  nextDndStartTs: number | null;
  nextDndEndTs: number | null;
}
