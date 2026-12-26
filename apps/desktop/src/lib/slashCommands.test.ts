import { describe, expect, it } from "bun:test";
import {
  extractMentionUserIds,
  parseDndMinutes,
  parseRemindArgs,
  parseSlashCommand,
  parseStatusArgs,
} from "./slashCommands";

describe("slashCommands", () => {
  it("parses slash commands and ignores normal text", () => {
    expect(parseSlashCommand("/shrug hello world")).toEqual({
      command: "/shrug",
      args: "hello world",
    });
    expect(parseSlashCommand("/mute")).toEqual({ command: "/mute", args: "" });
    expect(parseSlashCommand("hello /shrug")).toBeNull();
  });

  it("extracts user IDs from Slack mention tokens", () => {
    expect(extractMentionUserIds("<@U123|Alice> and <@U456|Bob>")).toEqual(["U123", "U456"]);
  });

  it("parses /dnd durations and off commands", () => {
    expect(parseDndMinutes("30m")).toBe(30);
    expect(parseDndMinutes("2h")).toBe(120);
    expect(parseDndMinutes("off")).toBe(0);
    expect(parseDndMinutes("")).toBe(30);
  });

  it("parses /status emoji + text and /remind natural time", () => {
    expect(parseStatusArgs(":palm_tree: On vacation")).toEqual({
      emoji: ":palm_tree:",
      text: "On vacation",
    });
    expect(parseStatusArgs("clear")).toEqual({ emoji: "", text: "" });
    expect(parseRemindArgs("me Check deploy in 20 minutes")).toEqual({
      text: "Check deploy",
      time: "in 20 minutes",
    });
  });
});
