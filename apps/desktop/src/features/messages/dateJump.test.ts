import { describe, expect, test } from "bun:test";
import {
  buildCalendarGrid,
  buildDateJumpPresets,
  parseLocalDateToUnixSecs,
  toLocalDateInputValue,
} from "./dateJump";

describe("dateJump", () => {
  test("parses valid YYYY-MM-DD local dates and rejects invalid ones", () => {
    const secs = parseLocalDateToUnixSecs("2026-12-26");
    expect(secs).not.toBeNull();
    expect(toLocalDateInputValue(new Date((secs ?? 0) * 1000))).toBe("2026-12-26");

    expect(parseLocalDateToUnixSecs("2026-02-31")).toBeNull();
    expect(parseLocalDateToUnixSecs("not-a-date")).toBeNull();
  });

  test("builds Slack-style presets in chronological order", () => {
    const now = new Date(2026, 11, 27, 14, 30, 0);
    const presets = buildDateJumpPresets(now);
    expect(presets.map((p) => p.id)).toEqual([
      "today",
      "yesterday",
      "last-week",
      "last-month",
      "beginning",
    ]);

    const yesterday = presets[1].target;
    const lastWeek = presets[2].target;
    expect(yesterday.kind).toBe("timestamp");
    expect(lastWeek.kind).toBe("timestamp");
    if (yesterday.kind === "timestamp" && lastWeek.kind === "timestamp") {
      expect(yesterday.unixSecs - lastWeek.unixSecs).toBe(6 * 86_400);
    }
  });

  test("builds 42-cell Sunday-first calendar grid marking today and disabling future days", () => {
    const now = new Date(2026, 11, 27, 10, 0, 0);
    const cells = buildCalendarGrid(2026, 11, now);
    expect(cells).toHaveLength(42);
    const today = cells.find((c) => c.key === "2026-12-27");
    const future = cells.find((c) => c.key === "2026-12-28");
    const past = cells.find((c) => c.key === "2026-12-15");
    expect(today?.isToday).toBe(true);
    expect(today?.isFuture).toBe(false);
    expect(future?.isFuture).toBe(true);
    expect(past?.inMonth).toBe(true);
    expect(past?.isFuture).toBe(false);
  });
});
