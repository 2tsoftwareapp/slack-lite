import { describe, expect, test } from "bun:test";
import { THEME_PRESETS, type ThemeTokens } from "./presets";

type Token = keyof ThemeTokens;

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const textPairs: [Token, Token][] = [
  ["accentFg", "accent"],
  ["accentFg", "accentHover"],
  ["sidebarActiveText", "sidebarActiveBg"],
  ["badgeText", "badgeBg"],
  ["dangerText", "dangerBg"],
  ["markText", "markBg"],
  ["previewText", "previewBg"],
  ["previewText", "previewHeaderBg"],
  ["previewMuted", "previewHeaderBg"],
  ["previewLink", "previewBg"],
  ["previewLink", "previewHeaderBg"],
];

const uiPairs: [Token, Token][] = [
  ["railActiveRing", "railBg"],
  ["railActiveRing", "railItemHover"],
  ["presenceError", "canvasElevated"],
  ["previewBorder", "previewBg"],
  ["previewBorder", "previewHeaderBg"],
  ["previewGridBorder", "previewBg"],
  ["previewGridBorder", "previewHeaderBg"],
];

for (const surface of ["canvasBg", "canvasSurface", "canvasElevated"] as const) {
  for (const text of [
    "textPrimary",
    "textSecondary",
    "textMuted",
    "link",
    "statusWarning",
  ] as const) {
    textPairs.push([text, surface]);
  }
}

for (const { id, tokens } of THEME_PRESETS) {
  describe(id, () => {
    for (const [pairs, minimum] of [
      [textPairs, 4.5],
      [uiPairs, 3],
    ] as const) {
      for (const [foreground, background] of pairs) {
        test(`${foreground} on ${background} meets ${minimum}:1`, () => {
          expect(contrast(tokens[foreground], tokens[background])).toBeGreaterThanOrEqual(minimum);
        });
      }
    }
  });
}
