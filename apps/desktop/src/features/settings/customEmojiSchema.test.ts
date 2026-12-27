import { describe, expect, test } from "bun:test";
import {
  aliasEmojiSchema,
  filterCustomEmojiEntries,
  normalizeEmojiName,
  suggestEmojiNameFromFile,
  uploadEmojiSchema,
} from "./customEmojiSchema";

describe("customEmojiSchema", () => {
  test("normalizes emoji names and suggests names from filenames", () => {
    expect(normalizeEmojiName(":Party Parrot!:")).toBe("party_parrot");
    expect(suggestEmojiNameFromFile("Ship-It Rocket.png")).toBe("ship-it_rocket");
  });

  test("validates upload and alias schemas and rejects self-aliases", () => {
    expect(uploadEmojiSchema.safeParse({ name: ":ship_it:" }).success).toBe(true);
    expect(uploadEmojiSchema.safeParse({ name: "!!!" }).success).toBe(false);
    expect(aliasEmojiSchema.safeParse({ name: "launch", aliasFor: "shipit" }).success).toBe(true);
    expect(aliasEmojiSchema.safeParse({ name: "shipit", aliasFor: "shipit" }).success).toBe(false);
  });

  test("filters entries by query and tab (all / images / aliases)", () => {
    const entries = [
      { name: "shipit", url: "https://example.com/shipit.png", aliasFor: null },
      { name: "launch", url: "https://example.com/shipit.png", aliasFor: "shipit" },
    ];
    expect(filterCustomEmojiEntries(entries, "", "images")).toHaveLength(1);
    expect(filterCustomEmojiEntries(entries, "", "aliases")).toHaveLength(1);
    expect(filterCustomEmojiEntries(entries, "ship", "all")).toHaveLength(2);
    expect(filterCustomEmojiEntries(entries, "launch", "all")).toHaveLength(1);
  });
});
