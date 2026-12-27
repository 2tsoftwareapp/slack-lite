import { describe, expect, test } from "bun:test";
import {
  formatProfileStatus,
  formatUserLocalTime,
  resolveProfileDisplayName,
} from "./userProfileUtils";

describe("userProfileUtils", () => {
  test("formats user local time from IANA timezone or UTC offset", () => {
    const fixedUtc = new Date(Date.UTC(2026, 11, 27, 5, 30, 0));
    expect(formatUserLocalTime(32400, "Asia/Tokyo", fixedUtc)).toBe("2:30 PM local time");
    expect(formatUserLocalTime(-18000, null, fixedUtc)).toBe("12:30 AM local time");
    expect(formatUserLocalTime(null, null, fixedUtc)).toBeNull();
  });

  test("resolves display name and status emoji + text", () => {
    expect(resolveProfileDisplayName({ id: "U1", displayName: "Bob", realName: "Bob T" })).toBe(
      "Bob",
    );
    expect(resolveProfileDisplayName({ id: "U1", realName: "Bob T" })).toBe("Bob T");
    expect(formatProfileStatus(":rocket:", "Shipping")).toBe("🚀 Shipping");
    expect(formatProfileStatus(null, "  ")).toBeNull();
  });
});
