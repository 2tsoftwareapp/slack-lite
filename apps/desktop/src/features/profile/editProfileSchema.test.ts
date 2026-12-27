import { describe, expect, test } from "bun:test";
import { buildTimezoneOptions, editProfileSchema } from "./editProfileSchema";

describe("editProfileSchema", () => {
  test("validates profile fields and rejects empty display name", () => {
    const ok = editProfileSchema.safeParse({
      displayName: "  Alice Nguyen ",
      title: "  Principal Architect ",
      pronouns: " she/her ",
      tz: "Asia/Tokyo",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.displayName).toBe("Alice Nguyen");
      expect(ok.data.title).toBe("Principal Architect");
    }
    expect(
      editProfileSchema.safeParse({ displayName: "   ", title: "", pronouns: "", tz: "UTC" })
        .success,
    ).toBe(false);
  });

  test("includes custom user timezone in options without duplicates", () => {
    const opts = buildTimezoneOptions("Pacific/Auckland");
    expect(opts.some((o) => o.id === "Pacific/Auckland")).toBe(true);
    expect(opts.filter((o) => o.id === "Asia/Tokyo")).toHaveLength(1);
  });
});
