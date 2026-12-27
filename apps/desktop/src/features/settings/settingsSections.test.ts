import { describe, expect, it } from "bun:test";
import {
  filterSettingsSections,
  resolveSettingsSection,
  settingsSections,
} from "./settingsSections";

describe("settings sections", () => {
  it("lists all six sections once in navigation order", () => {
    expect(settingsSections.map(({ id }) => id)).toEqual([
      "appearance",
      "notifications",
      "messages",
      "ai",
      "workspaces",
      "system",
    ]);
  });

  it("matches titles, descriptions and keywords case-insensitively", () => {
    for (const [query, expected] of [
      ["  DISPlay ", "appearance"],
      ["writing", "messages"],
      ["DnD", "notifications"],
      ["emoji", "messages"],
      ["cache", "system"],
      ["theme", "appearance"],
      ["UPDATE", "system"],
    ] as const) {
      expect(filterSettingsSections(query).map(({ id }) => id)).toEqual([expected]);
    }
  });

  it("returns all sections for a blank query and none for an unknown term", () => {
    expect(filterSettingsSections("  ")).toEqual(settingsSections);
    expect(filterSettingsSections("unrecognized")).toEqual([]);
  });

  it("accepts persisted IDs and falls back for missing or invalid values", () => {
    for (const { id } of settingsSections) {
      expect(resolveSettingsSection(id)).toBe(id);
    }
    for (const value of [null, "", "old-settings", "SYSTEM", "constructor"]) {
      expect(resolveSettingsSection(value)).toBe("appearance");
    }
  });
});
