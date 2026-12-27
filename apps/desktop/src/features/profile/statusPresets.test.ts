import { describe, expect, test } from "bun:test";
import { computeStatusExpiration, statusFormSchema, toStatusEmojiCode } from "./statusPresets";

describe("statusPresets", () => {
  const now = new Date(2026, 11, 23, 10, 0, 0); // Wed Dec 23 2026, local
  const nowSecs = Math.floor(now.getTime() / 1000);

  test("computes relative expirations", () => {
    expect(computeStatusExpiration("never", 0, now)).toBe(0);
    expect(computeStatusExpiration("30m", 0, now)).toBe(nowSecs + 1800);
    expect(computeStatusExpiration("4h", 0, now)).toBe(nowSecs + 14400);
    expect(computeStatusExpiration("custom", 45, now)).toBe(nowSecs + 2700);
    expect(computeStatusExpiration("custom", 0, now)).toBe(0);
  });

  test("computes end of today and end of week (Sunday)", () => {
    const today = new Date(computeStatusExpiration("today", 0, now) * 1000);
    expect([today.getDate(), today.getHours(), today.getMinutes()]).toEqual([23, 23, 59]);
    const week = new Date(computeStatusExpiration("week", 0, now) * 1000);
    expect(week.getDay()).toBe(0);
    expect(week.getDate()).toBe(27);
  });

  test("validates status text and normalizes emoji codes", () => {
    const ok = statusFormSchema.safeParse({
      emoji: ":x:",
      text: "  Heads down ",
      expiry: "1h",
      customMinutes: "",
    });
    expect(ok.success && ok.data.text).toBe("Heads down");
    expect(
      statusFormSchema.safeParse({
        emoji: "",
        text: "a".repeat(101),
        expiry: "never",
        customMinutes: "",
      }).success,
    ).toBe(false);
    expect(toStatusEmojiCode("+1::skin-tone-3")).toBe(":+1::skin-tone-3:");
    expect(toStatusEmojiCode("  ")).toBe("");
  });
});
