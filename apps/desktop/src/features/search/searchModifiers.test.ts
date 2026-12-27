import { describe, expect, test } from "bun:test";
import type { SearchHit } from "@/lib/searchHits";
import type { Conversation, Message, WorkspaceUser } from "@/types";
import {
  appendModifierPrefix,
  applyModifierSuggestion,
  getModifierSuggestions,
} from "./modifierAutocomplete";
import {
  addModifierToQuery,
  clearModifiersFromQuery,
  matchesSearchModifiers,
  parseSearchQuery,
  removeModifierFromQuery,
} from "./searchModifiers";

const makeChannel = (
  id: string,
  name: string,
  conversationType: Conversation["conversationType"],
): Conversation => ({
  id,
  workspaceId: "W1",
  name,
  conversationType,
  topic: null,
  purpose: null,
  isArchived: false,
  isMember: true,
  numMembers: 5,
  dmUserId: null,
  avatarUrl: null,
  isBot: false,
  lastMessageTs: "1700000200.000000",
  sortOrder: null,
  hasUnreads: false,
  mentionCount: 0,
  sectionName: null,
});

const CHANNELS: Conversation[] = [
  makeChannel("C_ALPHA", "alpha-dev", "public_channel"),
  makeChannel("C_ZEBRA", "zebra-ops", "private_channel"),
];

const USERS: WorkspaceUser[] = [
  {
    id: "U_BOB",
    workspaceId: "W1",
    username: "bob",
    displayName: "Bob",
    realName: "Bob Smith",
    avatarUrl: null,
    isBot: false,
  },
  {
    id: "U_ALICE",
    workspaceId: "W1",
    username: "alice",
    displayName: "Alice",
    realName: "Alice Nguyen",
    avatarUrl: null,
    isBot: false,
  },
];

const makeHit = (overrides: Partial<Message> = {}): SearchHit => ({
  source: "local",
  kind: "local",
  archived: false,
  message: {
    workspaceId: "W1",
    ts: "1700000200.000000",
    channelId: "C_ALPHA",
    userId: "U_BOB",
    userName: "Bob",
    avatarUrl: null,
    text: "Shipped release notes https://example.com/release",
    threadTs: null,
    editedTs: null,
    deleted: false,
    createdAt: Math.floor(new Date(2026, 5, 15, 12, 0, 0).getTime() / 1000),
    replyCount: 2,
    reactions: [{ name: "tada", count: 1, users: ["U_ALICE"] }],
    files: [
      {
        id: "F1",
        name: "spec.pdf",
        title: "Spec",
        mimetype: "application/pdf",
        filetype: "pdf",
        size: 100,
        urlPrivate: null,
        thumbUrl: null,
      },
    ],
    attachments: [],
    ...overrides,
  },
});

describe("searchModifiers", () => {
  test("parses, adds, replaces date bounds, and removes modifiers cleanly", () => {
    const parsed = parseSearchQuery("in:#alpha-dev from:@bob release notes has:file");
    expect(parsed.modifiers).toHaveLength(3);
    expect(parsed.freeText).toBe("release notes");

    expect(removeModifierFromQuery("in:#alpha-dev from:@bob release", 0)).toBe("from:@bob release");
    expect(clearModifiersFromQuery("in:#alpha-dev from:@bob release")).toBe("release");
    expect(addModifierToQuery("after:2026-01-01 release", "after", "2026-06-01")).toBe(
      "after:2026-06-01 release",
    );
  });

  test("filters hits by in:, from:, has:, is:, and date bounds", () => {
    const channelsById = new Map(CHANNELS.map((c) => [c.id, c]));
    const usersById = new Map(USERS.map((u) => [u.id, u]));
    const savedKeys = new Set(["C_ALPHA:1700000200.000000"]);
    const hit = makeHit();

    expect(
      matchesSearchModifiers(
        hit,
        parseSearchQuery(
          "in:#alpha-dev from:@bob has:file has:link has:reaction is:thread is:saved",
        ).modifiers,
        channelsById,
        usersById,
        savedKeys,
      ),
    ).toBe(true);

    expect(
      matchesSearchModifiers(
        hit,
        parseSearchQuery("in:#zebra-ops").modifiers,
        channelsById,
        usersById,
      ),
    ).toBe(false);

    expect(
      matchesSearchModifiers(
        hit,
        parseSearchQuery("after:2026-06-10 before:2026-06-20").modifiers,
        channelsById,
        usersById,
      ),
    ).toBe(true);

    expect(
      matchesSearchModifiers(
        hit,
        parseSearchQuery("on:2026-06-15").modifiers,
        channelsById,
        usersById,
      ),
    ).toBe(true);

    expect(
      matchesSearchModifiers(
        hit,
        parseSearchQuery("after:2026-06-16").modifiers,
        channelsById,
        usersById,
      ),
    ).toBe(false);

    expect(
      matchesSearchModifiers(hit, parseSearchQuery("-release").modifiers, channelsById, usersById),
    ).toBe(false);

    expect(
      matchesSearchModifiers(hit, parseSearchQuery("-draft").modifiers, channelsById, usersById),
    ).toBe(true);
  });
});

describe("modifierAutocomplete", () => {
  test("suggests channels for in:, users for from:, enum for has:, dates for after:", () => {
    const ch = getModifierSuggestions("deploy in:alp", CHANNELS, USERS);
    expect(ch[0]?.insertToken).toBe("in:#alpha-dev ");

    const people = getModifierSuggestions("from:bo", CHANNELS, USERS);
    expect(people[0]?.insertToken).toBe("from:@bob ");

    const hasOpts = getModifierSuggestions("has:fi", CHANNELS, USERS);
    expect(hasOpts[0]?.insertToken).toBe("has:file ");

    const dates = getModifierSuggestions("after:", CHANNELS, USERS, new Date(2026, 5, 15));
    expect(dates[0]?.insertToken).toBe("after:2026-06-15 ");

    const keys = getModifierSuggestions("fr", CHANNELS, USERS);
    expect(keys[0]?.insertToken).toBe("from:");
  });

  test("applies modifier suggestions and prefixes without losing prior query", () => {
    expect(applyModifierSuggestion("deploy in:alp", "in:#alpha-dev ")).toBe(
      "deploy in:#alpha-dev ",
    );
    expect(applyModifierSuggestion("fr", "from:")).toBe("from:");
    expect(appendModifierPrefix("release", "has")).toBe("release has:");
  });
});
