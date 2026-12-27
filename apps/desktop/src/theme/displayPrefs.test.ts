import { describe, expect, test } from "bun:test";
import {
  clampUiZoom,
  extractSidebarSwatches,
  parseSlackSidebarTheme,
  resolveThemeForOs,
  slackSidebarThemeSchema,
  UI_ZOOM_DEFAULT,
  UI_ZOOM_MAX,
  UI_ZOOM_MIN,
} from "./displayPrefs";

const SLACK_CLASSIC_8 = "#3F0E40,#350D36,#1164A3,#FFFFFF,#350D36,#FFFFFF,#2BAC76,#CD2553";
const SLACK_MODERN_10 = `${SLACK_CLASSIC_8},#2C0A2D,#F8F8F8`;

describe("displayPrefs", () => {
  test("resolves OS Light/Dark sync while preserving preset family", () => {
    expect(resolveThemeForOs("manual", "midnight", false)).toBe("midnight");
    expect(resolveThemeForOs("system", "aubergine-dark", false)).toBe("aubergine-light");
    expect(resolveThemeForOs("system", "aubergine-light", true)).toBe("aubergine-dark");
    expect(resolveThemeForOs("system", "midnight", false)).toBe("daylight");
    expect(resolveThemeForOs("system", "daylight", true)).toBe("midnight");
  });

  test("parses valid 8-hex and 10-hex Slack sidebar themes and rejects invalid input", () => {
    const eight = parseSlackSidebarTheme(SLACK_CLASSIC_8);
    expect(eight?.sidebarBg).toBe("#3F0E40");
    expect(eight?.sidebarActiveBg).toBe("#1164A3");
    expect(eight?.presenceOnline).toBe("#2BAC76");
    expect(eight?.badgeBg).toBe("#CD2553");
    expect(eight?.topBarBg).toBeUndefined();

    const ten = parseSlackSidebarTheme(SLACK_MODERN_10);
    expect(ten?.topBarBg).toBe("#2C0A2D");
    expect(ten?.topBarText).toBe("#F8F8F8");

    expect(extractSidebarSwatches(SLACK_CLASSIC_8)).toHaveLength(8);
    expect(parseSlackSidebarTheme("#FFF,#000")).toBeNull();
    expect(slackSidebarThemeSchema.safeParse(SLACK_CLASSIC_8).success).toBe(true);
    expect(slackSidebarThemeSchema.safeParse("#123456,#abcdef").success).toBe(false);
    expect(slackSidebarThemeSchema.safeParse("").success).toBe(true);
  });

  test("clamps UI zoom within 75%..150%", () => {
    expect(clampUiZoom(50)).toBe(UI_ZOOM_MIN);
    expect(clampUiZoom(200)).toBe(UI_ZOOM_MAX);
    expect(clampUiZoom(110)).toBe(110);
    expect(clampUiZoom(Number.NaN)).toBe(UI_ZOOM_DEFAULT);
  });
});
