import { describe, expect, test } from "bun:test";
import { applySuggestion, detectSuggestTrigger, matchComposerShortcut } from "./composerSuggest";

describe("composerSuggest", () => {
  test("detects @mention triggers at start or after whitespace", () => {
    expect(detectSuggestTrigger("@ali", 4)).toEqual({
      kind: "mention",
      query: "ali",
      start: 0,
      end: 4,
    });
    expect(detectSuggestTrigger("hello @ch", 9)).toEqual({
      kind: "mention",
      query: "ch",
      start: 6,
      end: 9,
    });
    expect(detectSuggestTrigger("foo@bar.com", 11)).toBeNull();
  });

  test("detects #channel triggers", () => {
    expect(detectSuggestTrigger("see #eng-ops", 12)).toEqual({
      kind: "channel",
      query: "eng-ops",
      start: 4,
      end: 12,
    });
  });

  test("detects :emoji triggers after 2+ chars", () => {
    expect(detectSuggestTrigger(":t", 2)).toBeNull();
    expect(detectSuggestTrigger("nice :roc", 9)).toEqual({
      kind: "emoji",
      query: "roc",
      start: 5,
      end: 9,
    });
  });

  test("detects /slash commands at start of input only", () => {
    expect(detectSuggestTrigger("/shr", 4)).toEqual({
      kind: "slash",
      query: "shr",
      start: 0,
      end: 4,
    });
    expect(detectSuggestTrigger("hello /shr", 10)).toBeNull();
  });

  test("replaces active trigger token cleanly", () => {
    const trigger = detectSuggestTrigger("hi @al there", 6)!;
    const res = applySuggestion("hi @al there", trigger, "<@U1|Alice> ");
    expect(res.next).toBe("hi <@U1|Alice>  there");
    expect(res.cursor).toBe(15);
  });

  test("matches official Slack formatting shortcuts", () => {
    expect(
      matchComposerShortcut({ key: "b", metaKey: true, ctrlKey: false, shiftKey: false }),
    ).toBe("bold");
    expect(
      matchComposerShortcut({ key: "i", metaKey: false, ctrlKey: true, shiftKey: false }),
    ).toBe("italic");
    expect(matchComposerShortcut({ key: "x", metaKey: true, ctrlKey: false, shiftKey: true })).toBe(
      "strike",
    );
    expect(matchComposerShortcut({ key: "c", metaKey: true, ctrlKey: false, shiftKey: true })).toBe(
      "code",
    );
    expect(matchComposerShortcut({ key: "9", metaKey: true, ctrlKey: false, shiftKey: true })).toBe(
      "quote",
    );
  });
});
