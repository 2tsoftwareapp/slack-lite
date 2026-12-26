import { describe, expect, test } from "bun:test";
import type { WorkspaceUser } from "@/types";
import { formatReactorNames, resolveReactors } from "./reactionUsers";

const users = new Map<string, WorkspaceUser>([
  [
    "U_BOB",
    {
      id: "U_BOB",
      workspaceId: "W1",
      username: "bob",
      realName: "Bob Smith",
      displayName: "Bob",
      avatarUrl: null,
      isBot: false,
    },
  ],
  [
    "U_CHARLIE",
    {
      id: "U_CHARLIE",
      workspaceId: "W1",
      username: "charlie",
      realName: "Charlie Kim",
      displayName: "Charlie",
      avatarUrl: null,
      isBot: false,
    },
  ],
]);

describe("reactionUsers", () => {
  test("resolves reactors with You first and formats Slack-style summary text", () => {
    const two = resolveReactors(["U_BOB", "U_ME"], users, "U_ME");
    expect(two[0].name).toBe("You");
    expect(formatReactorNames(two, 2)).toBe("You and Bob");

    const three = resolveReactors(["U_BOB", "U_CHARLIE", "U_ME"], users, "U_ME");
    expect(formatReactorNames(three, 3)).toBe("You, Bob, and Charlie");
    expect(formatReactorNames(three, 5)).toBe("You, Bob, Charlie, and 2 others");
  });
});
