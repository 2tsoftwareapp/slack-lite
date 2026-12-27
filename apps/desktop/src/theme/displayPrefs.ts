import { z } from "zod";
import type { ThemeId, ThemeTokens } from "./presets";

export type ThemeSyncMode = "manual" | "system";
export type ClockFormat = "12h" | "24h";

export const UI_ZOOM_MIN = 75;
export const UI_ZOOM_MAX = 150;
export const UI_ZOOM_STEP = 10;
export const UI_ZOOM_DEFAULT = 100;

const SYNC_MODE_KEY = "slacklite:theme-sync-mode";
const CUSTOM_SIDEBAR_KEY = "slacklite:custom-sidebar-theme";
const UI_ZOOM_KEY = "slacklite:ui-zoom";
const CLOCK_FORMAT_KEY = "slacklite:clock-format";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const slackSidebarThemeSchema = z
  .string()
  .trim()
  .refine(
    (raw) => {
      if (!raw) return true;
      const parts = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return (
        (parts.length === 8 || parts.length === 10) && parts.every((c) => HEX_COLOR_RE.test(c))
      );
    },
    {
      message: "Paste 8 or 10 comma-separated #RRGGBB hex colors from Slack's custom theme export.",
    },
  );

export function parseSlackSidebarTheme(
  raw: string | null | undefined,
): Partial<ThemeTokens> | null {
  if (!raw?.trim()) return null;
  const parts = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if ((parts.length !== 8 && parts.length !== 10) || !parts.every((c) => HEX_COLOR_RE.test(c))) {
    return null;
  }
  const [
    columnBg,
    menuHoverBg,
    activeItemBg,
    activeItemText,
    hoverItemBg,
    textColor,
    activePresence,
    mentionBadge,
    topNavBg,
    topNavText,
  ] = parts;

  const overrides: Partial<ThemeTokens> = {
    sidebarBg: columnBg,
    railBg: columnBg,
    sidebarBorder: menuHoverBg,
    railBorder: menuHoverBg,
    railItemBg: menuHoverBg,
    sidebarActiveBg: activeItemBg,
    railActiveRing: activeItemBg,
    sidebarActiveText: activeItemText,
    sidebarHover: hoverItemBg,
    railItemHover: hoverItemBg,
    sidebarText: textColor,
    sidebarTextMuted: `${textColor}B8`,
    presenceOnline: activePresence,
    badgeBg: mentionBadge,
    badgeBorder: mentionBadge,
  };
  if (topNavBg) {
    overrides.topBarBg = topNavBg;
    overrides.topBarBorder = topNavBg;
  }
  if (topNavText) {
    overrides.topBarText = topNavText;
  }
  return overrides;
}

export function extractSidebarSwatches(raw: string | null | undefined): string[] {
  if (!raw?.trim()) return [];
  const parts = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((c) => HEX_COLOR_RE.test(c));
  return parts.length === 8 || parts.length === 10 ? parts : [];
}

export function resolveThemeForOs(
  mode: ThemeSyncMode,
  baseThemeId: ThemeId,
  prefersDark: boolean,
): ThemeId {
  if (mode !== "system") return baseThemeId;
  const useAltFamily = baseThemeId === "midnight" || baseThemeId === "daylight";
  if (prefersDark) return useAltFamily ? "midnight" : "aubergine-dark";
  return useAltFamily ? "daylight" : "aubergine-light";
}

export function getOsPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function subscribeOsColorScheme(onChange: (prefersDark: boolean) => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = (event: MediaQueryListEvent) => onChange(event.matches);
  media.addEventListener("change", handler);
  return () => media.removeEventListener("change", handler);
}

export function clampUiZoom(pct: number): number {
  if (!Number.isFinite(pct)) return UI_ZOOM_DEFAULT;
  return Math.max(UI_ZOOM_MIN, Math.min(UI_ZOOM_MAX, Math.round(pct)));
}

export function applyUiZoom(pct: number): number {
  const clamped = clampUiZoom(pct);
  if (typeof document !== "undefined") {
    document.documentElement.style.zoom = clamped === 100 ? "" : `${clamped}%`;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(UI_ZOOM_KEY, String(clamped));
    } catch {
      // Ignore storage errors.
    }
  }
  return clamped;
}

export function loadSavedThemeSyncMode(): ThemeSyncMode {
  if (typeof window === "undefined") return "manual";
  try {
    return window.localStorage.getItem(SYNC_MODE_KEY) === "system" ? "system" : "manual";
  } catch {
    return "manual";
  }
}

export function saveThemeSyncMode(mode: ThemeSyncMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SYNC_MODE_KEY, mode);
  } catch {
    // Ignore storage errors.
  }
}

export function loadSavedCustomSidebarTheme(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(CUSTOM_SIDEBAR_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveCustomSidebarTheme(raw: string): void {
  if (typeof window === "undefined") return;
  try {
    if (raw.trim()) window.localStorage.setItem(CUSTOM_SIDEBAR_KEY, raw.trim());
    else window.localStorage.removeItem(CUSTOM_SIDEBAR_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function loadSavedUiZoom(): number {
  if (typeof window === "undefined") return UI_ZOOM_DEFAULT;
  try {
    const raw = window.localStorage.getItem(UI_ZOOM_KEY);
    return raw ? clampUiZoom(Number.parseInt(raw, 10)) : UI_ZOOM_DEFAULT;
  } catch {
    return UI_ZOOM_DEFAULT;
  }
}

export function loadSavedClockFormat(): ClockFormat {
  if (typeof window === "undefined") return "12h";
  try {
    return window.localStorage.getItem(CLOCK_FORMAT_KEY) === "24h" ? "24h" : "12h";
  } catch {
    return "12h";
  }
}

export function saveClockFormat(format: ClockFormat): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLOCK_FORMAT_KEY, format);
  } catch {
    // Ignore storage errors.
  }
}
