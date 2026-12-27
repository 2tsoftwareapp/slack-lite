import { describe, expect, test } from "bun:test";
import type { SearchHit } from "@/lib/searchHits";
import type { Conversation, WorkspaceFileItem, WorkspaceUser } from "@/types";
import {
  isCanvasFileItem,
  searchChannelsUnified,
  searchFilesUnified,
  searchPeopleUnified,
  sortSearchHits,
} from "./unifiedSearch";

describe("unifiedSearch", () => {
  test("sorts message hits by Most relevant vs Most recent", () => {
    const olderExact: SearchHit = {
      source: "local",
      kind: "local",
      archived: false,
      message: {
        workspaceId: "W1",
        channelId: "C1",
        ts: "100.0",
        userId: "U1",
        userName: "Alice",
        avatarUrl: null,
        text: "roadmap",
        threadTs: null,
        replyCount: 0,
        latestReplyTs: null,
        replyUsers: [],
        editedTs: null,
        deleted: false,
        reactions: [],
        files: [],
        attachments: [],
        createdAt: 100,
      },
    };
    const newerPartial: SearchHit = {
      ...olderExact,
      message: {
        ...olderExact.message,
        ts: "200.0",
        text: "check the roadmap later",
        createdAt: 200,
      },
    };

    const byRelevant = sortSearchHits(
      [newerPartial, olderExact],
      "roadmap",
      ["roadmap"],
      "relevant",
    );
    expect(byRelevant[0].message.ts).toBe("100.0");

    const byRecent = sortSearchHits([olderExact, newerPartial], "roadmap", ["roadmap"], "recent");
    expect(byRecent[0].message.ts).toBe("200.0");
  });

  test("filters channels, people, files, and canvases cleanly", () => {
    const channels: Conversation[] = [
      {
        workspaceId: "W1",
        id: "C1",
        name: "alpha-dev",
        conversationType: "public_channel",
        isArchived: false,
        isMember: true,
        numMembers: 5,
        dmUserId: null,
        topic: "Architecture",
        purpose: null,
        avatarUrl: null,
        isBot: false,
        lastMessageTs: "200",
        sortOrder: null,
        hasUnreads: false,
        mentionCount: 0,
        sectionName: null,
        isExtShared: false,
      },
    ];
    expect(searchChannelsUnified(channels, "alpha", ["alpha"], "relevant")).toHaveLength(1);

    const people: WorkspaceUser[] = [
      {
        workspaceId: "W1",
        id: "U1",
        username: "alice",
        displayName: "Alice",
        realName: "Alice Nguyen",
        avatarUrl: null,
        isBot: false,
      },
    ];
    expect(searchPeopleUnified(people, "alice", ["alice"])).toHaveLength(1);

    const files: WorkspaceFileItem[] = [
      {
        channelId: "C1",
        messageTs: "100.0",
        userName: "Alice",
        createdAt: 100,
        file: {
          id: "F1",
          name: "architecture.md",
          title: "Architecture Canvas",
          mimetype: "text/markdown",
          filetype: "md",
          size: 500,
          urlPrivate: null,
          thumbUrl: null,
          textPreview: null,
        },
      },
      {
        channelId: "C1",
        messageTs: "200.0",
        userName: "Bob",
        createdAt: 200,
        file: {
          id: "F2",
          name: "architecture.png",
          title: "Architecture Diagram",
          mimetype: "image/png",
          filetype: "png",
          size: 900,
          urlPrivate: null,
          thumbUrl: null,
          textPreview: null,
        },
      },
    ];
    expect(isCanvasFileItem(files[0])).toBe(true);
    expect(isCanvasFileItem(files[1])).toBe(false);
    expect(
      searchFilesUnified(files, "architecture", ["architecture"], "recent", false),
    ).toHaveLength(2);
    expect(
      searchFilesUnified(files, "architecture", ["architecture"], "recent", true),
    ).toHaveLength(1);
  });
});
