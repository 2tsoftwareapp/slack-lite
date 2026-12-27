import { describe, expect, test } from "bun:test";
import { isJumbomojiMessage } from "./jumbomoji";

describe("jumbomoji", () => {
  test("detects Unicode, Slack shortcode, and known custom emoji-only messages", () => {
    expect(isJumbomojiMessage("🎉")).toBe(true);
    expect(isJumbomojiMessage("🎉 🔥 🚀")).toBe(true);
    expect(isJumbomojiMessage(":tada: :rocket:")).toBe(true);
    expect(
      isJumbomojiMessage(":party_parrot:", { party_parrot: "https://example.com/p.gif" }),
    ).toBe(true);
    expect(isJumbomojiMessage("👍🏾 🙌🏾")).toBe(true);
  });

  test("rejects messages with regular text, unknown shortcodes, or >23 emojis", () => {
    expect(isJumbomojiMessage("")).toBe(false);
    expect(isJumbomojiMessage("Hello 🎉")).toBe(false);
    expect(isJumbomojiMessage(":not_a_real_emoji:")).toBe(false);
    expect(isJumbomojiMessage("🎉".repeat(24))).toBe(false);
    expect(isJumbomojiMessage("🎉".repeat(23))).toBe(true);
  });
});
