import { describe, expect, test } from "bun:test";
import type { Conversation, Message, SlackConnectInvite } from "@/types";
import { buildActivityItems, filterActivityItems } from "./activityFeed";

const convs: Conversation[] = [
  {
    id: "C1",
    workspaceId: "W1",
    name: "general",
    conversationType: "public_channel",
    isMember: true,
    isBot: false,
    hasUnreads: true,
    mentionCount: 2,
    lastMessageTs: "1700000500.000100",
    dmUserId: null,
    avatarUrl: null,
    topic: null,
    purpose: null,
    numMembers: 5,
    sectionName: null,
    isExtShared: false,
    isArchived: false,
    sortOrder: 0,
  },
  {
    id: "D_BOT",
    workspaceId: "W1",
    name: "GitHub",
    conversationType: "im",
    isMember: true,
    isBot: true,
    hasUnreads: true,
    mentionCount: 1,
    lastMessageTs: "1700000400.000100",
    dmUserId: "U_BOT",
    avatarUrl: null,
    topic: null,
    purpose: null,
    numMembers: 2,
    sectionName: null,
    isExtShared: false,
    isArchived: false,
    sortOrder: 0,
  },
];

const ownMsg: Message = {
  workspaceId: "W1",
  channelId: "C1",
  ts: "1700000300.000100",
  userId: "U_ME",
  userName: "Alice",
  avatarUrl: null,
  text: "Shipped release!",
  threadTs: null,
  replyCount: 3,
  latestReplyTs: "1700000450.000100",
  editedTs: null,
  deleted: false,
  reactions: [{ name: "tada", count: 2, users: ["U_BOB", "U_CHARLIE"] }],
  files: [],
  attachments: [],
  createdAt: 1700000300,
};

const invites: SlackConnectInvite[] = [
  {
    id: "INV1",
    direction: "incoming",
    channelId: "C_EXT",
    channelName: "partner-acme",
    invitingTeamName: "Acme Corp",
    invitingUserName: "CEO",
    recipientEmail: null,
    status: "pending",
    dateCreated: 1700000350,
  },
];

describe("activityFeed", () => {
  test("builds and filters all 5 activity categories and respects readIds", () => {
    const items = buildActivityItems({
      ownUserId: "U_ME",
      conversations: convs,
      threads: [ownMsg],
      messages: [ownMsg],
      invites,
      readIds: new Set(),
    });

    expect(items.map((i) => i.category).sort()).toEqual([
      "apps",
      "invitations",
      "mentions",
      "reactions",
      "threads",
    ]);
    expect(filterActivityItems(items, "mentions", false)).toHaveLength(1);
    expect(filterActivityItems(items, "reactions", false)).toHaveLength(1);
    expect(filterActivityItems(items, "invitations", false)).toHaveLength(1);

    const allRead = buildActivityItems({
      ownUserId: "U_ME",
      conversations: convs,
      threads: [ownMsg],
      messages: [ownMsg],
      invites,
      readIds: new Set(items.map((i) => i.id)),
    });
    expect(filterActivityItems(allRead, "all", true)).toHaveLength(0);
  });
});
