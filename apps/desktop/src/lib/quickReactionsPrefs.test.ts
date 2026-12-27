import { describe, expect, it } from "bun:test";
import {
  DEFAULT_QUICK_REACTIONS,
  isDefaultQuickReactions,
  normalizeShortcode,
  parseQuickReactions,
  type QuickReactionTuple,
  updateQuickReactionSlot,
} from "./quickReactionsPrefs";

describe("quickReactionsPrefs", () => {
  it("normalizes shortcodes by trimming whitespace and colons", () => {
    expect(normalizeShortcode(" :fire: ")).toBe("fire");
    expect(normalizeShortcode(":+1::skin-tone-3:")).toBe("+1::skin-tone-3");
    expect(normalizeShortcode(":::")).toBe("");
  });

  it("falls back to defaults for missing, malformed, or duplicate storage values", () => {
    expect(parseQuickReactions(null)).toEqual([...DEFAULT_QUICK_REACTIONS]);
    expect(parseQuickReactions("not-json")).toEqual([...DEFAULT_QUICK_REACTIONS]);
    expect(parseQuickReactions(JSON.stringify(["fire", "rocket"]))).toEqual([
      ...DEFAULT_QUICK_REACTIONS,
    ]);
    expect(parseQuickReactions(JSON.stringify(["fire", "", "rocket"]))).toEqual([
      ...DEFAULT_QUICK_REACTIONS,
    ]);
    expect(parseQuickReactions(JSON.stringify(["fire", "fire", "rocket"]))).toEqual([
      ...DEFAULT_QUICK_REACTIONS,
    ]);
  });

  it("parses valid custom quick-reaction tuples including skin tones", () => {
    expect(parseQuickReactions(JSON.stringify([":fire:", "clap::skin-tone-3", "shipit"]))).toEqual([
      "fire",
      "clap::skin-tone-3",
      "shipit",
    ]);
  });

  it("updates a single slot and swaps when choosing an emoji already in another slot", () => {
    const initial: QuickReactionTuple = ["+1", "eyes", "white_check_mark"];
    const updated = updateQuickReactionSlot(initial, 1, ":rocket:");
    expect(updated).toEqual(["+1", "rocket", "white_check_mark"]);

    const swapped = updateQuickReactionSlot(updated, 0, "white_check_mark");
    expect(swapped).toEqual(["white_check_mark", "rocket", "+1"]);

    expect(updateQuickReactionSlot(swapped, 0, "white_check_mark")).toBe(swapped);
    expect(updateQuickReactionSlot(swapped, 0, "   ")).toBe(swapped);
  });

  it("detects whether a tuple matches defaults", () => {
    expect(isDefaultQuickReactions(["+1", "eyes", "white_check_mark"])).toBe(true);
    expect(isDefaultQuickReactions(["fire", "eyes", "white_check_mark"])).toBe(false);
  });
});
