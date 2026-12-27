import { describe, expect, test } from "bun:test";
import { formatQuickPoll, parseQuickPoll, parseSlashPollArgs, quickPollSchema } from "./quickPoll";

describe("quickPoll", () => {
  test("formats and round-trip parses a Slack-native poll message", () => {
    const text = formatQuickPoll("Where for lunch?", ["Ramen", "Sushi", "Tacos"]);
    expect(text).toContain("📊 *Poll: Where for lunch?*");
    expect(text).toContain(":one: Ramen");
    expect(text).toContain(":three: Tacos");

    const parsed = parseQuickPoll(text);
    expect(parsed).not.toBeNull();
    expect(parsed?.question).toBe("Where for lunch?");
    expect(parsed?.options.map((o) => `${o.emojiName}:${o.label}`)).toEqual([
      "one:Ramen",
      "two:Sushi",
      "three:Tacos",
    ]);
  });

  test("returns null for non-poll messages or polls with fewer than 2 options", () => {
    expect(parseQuickPoll("Hello team!")).toBeNull();
    expect(parseQuickPoll("📊 *Poll: Only one*\n:one: Alone")).toBeNull();
  });

  test("parses quoted /poll slash command arguments", () => {
    const parsed = parseSlashPollArgs('"Deploy tonight?" "Yes" "Tomorrow morning"');
    expect(parsed).toEqual({
      question: "Deploy tonight?",
      options: ["Yes", "Tomorrow morning"],
    });
    expect(parseSlashPollArgs('"Only question" "One option"')).toBeNull();
  });

  test("validates poll form payloads with Zod", () => {
    expect(
      quickPollSchema.safeParse({
        question: "Coffee?",
        options: ["Latte", "Espresso"],
        allowMultiple: false,
      }).success,
    ).toBe(true);
    expect(
      quickPollSchema.safeParse({ question: "", options: ["A", "B"], allowMultiple: false })
        .success,
    ).toBe(false);
    expect(
      quickPollSchema.safeParse({
        question: "Pick one",
        options: ["Only one", "   "],
        allowMultiple: true,
      }).success,
    ).toBe(false);
  });
});
