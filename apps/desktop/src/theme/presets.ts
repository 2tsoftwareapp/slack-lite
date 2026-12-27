import { DARK_THEME_PRESETS } from "./presetsDark";
import { LIGHT_THEME_PRESETS } from "./presetsLight";

export type ThemeId = "aubergine-dark" | "aubergine-light" | "midnight" | "daylight";

export interface ThemeTokens {
  topBarBg: string;
  topBarBorder: string;
  topBarText: string;
  topBarSearchBg: string;
  topBarSearchHover: string;
  railBg: string;
  railBorder: string;
  railItemBg: string;
  railItemHover: string;
  railActiveRing: string;
  sidebarBg: string;
  sidebarBorder: string;
  sidebarText: string;
  sidebarTextMuted: string;
  sidebarHover: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  canvasBg: string;
  canvasSurface: string;
  canvasElevated: string;
  canvasHover: string;
  canvasBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentFg: string;
  link: string;
  presenceOnline: string;
  statusWarning: string;
  presenceError: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  composerBg: string;
  composerBorder: string;
  composerFocusBorder: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  dangerMuted: string;
  markBg: string;
  markText: string;
  previewBg: string;
  previewText: string;
  previewMuted: string;
  previewHeaderBg: string;
  previewBorder: string;
  previewGridBorder: string;
  previewLink: string;
}

export interface ThemePreset {
  id: ThemeId;
  name: string;
  description: string;
  colorScheme: "dark" | "light";
  tokens: ThemeTokens;
}

export const DEFAULT_THEME_ID: ThemeId = "aubergine-dark";

export const THEME_PRESETS: readonly ThemePreset[] = [
  DARK_THEME_PRESETS[0],
  LIGHT_THEME_PRESETS[0],
  DARK_THEME_PRESETS[1],
  LIGHT_THEME_PRESETS[1],
];

export function getThemePreset(id: string | null | undefined): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}
