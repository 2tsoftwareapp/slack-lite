import { loadSavedCustomSidebarTheme, parseSlackSidebarTheme } from "./displayPrefs";
import { DEFAULT_THEME_ID, getThemePreset, type ThemeId, type ThemeTokens } from "./presets";

const THEME_STORAGE_KEY = "slacklite:theme";

const TOKEN_VAR_MAP: Record<keyof ThemeTokens, string> = {
  topBarBg: "--sl-topbar-bg",
  topBarBorder: "--sl-topbar-border",
  topBarText: "--sl-topbar-text",
  topBarSearchBg: "--sl-topbar-search-bg",
  topBarSearchHover: "--sl-topbar-search-hover",
  railBg: "--sl-rail-bg",
  railBorder: "--sl-rail-border",
  railItemBg: "--sl-rail-item-bg",
  railItemHover: "--sl-rail-item-hover",
  railActiveRing: "--sl-rail-active-ring",
  sidebarBg: "--sl-sidebar-bg",
  sidebarBorder: "--sl-sidebar-border",
  sidebarText: "--sl-sidebar-text",
  sidebarTextMuted: "--sl-sidebar-text-muted",
  sidebarHover: "--sl-sidebar-hover",
  sidebarActiveBg: "--sl-sidebar-active-bg",
  sidebarActiveText: "--sl-sidebar-active-text",
  canvasBg: "--sl-canvas-bg",
  canvasSurface: "--sl-canvas-surface",
  canvasElevated: "--sl-canvas-elevated",
  canvasHover: "--sl-canvas-hover",
  canvasBorder: "--sl-canvas-border",
  textPrimary: "--sl-text-primary",
  textSecondary: "--sl-text-secondary",
  textMuted: "--sl-text-muted",
  accent: "--sl-accent",
  accentHover: "--sl-accent-hover",
  accentFg: "--sl-accent-fg",
  link: "--sl-link",
  presenceOnline: "--sl-presence-online",
  statusWarning: "--sl-status-warning",
  presenceError: "--sl-presence-error",
  badgeBg: "--sl-badge-bg",
  badgeBorder: "--sl-badge-border",
  badgeText: "--sl-badge-text",
  composerBg: "--sl-composer-bg",
  composerBorder: "--sl-composer-border",
  composerFocusBorder: "--sl-composer-focus-border",
  dangerBg: "--sl-danger-bg",
  dangerBorder: "--sl-danger-border",
  dangerText: "--sl-danger-text",
  dangerMuted: "--sl-danger-muted",
  markBg: "--sl-mark-bg",
  markText: "--sl-mark-text",
  previewBg: "--sl-preview-bg",
  previewText: "--sl-preview-text",
  previewMuted: "--sl-preview-muted",
  previewHeaderBg: "--sl-preview-header-bg",
  previewBorder: "--sl-preview-border",
  previewGridBorder: "--sl-preview-grid-border",
  previewLink: "--sl-preview-link",
};

export function loadSavedThemeId(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return getThemePreset(saved).id;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function applyTheme(themeId: ThemeId, customSidebarRaw?: string): ThemeId {
  const preset = getThemePreset(themeId);
  const sidebarOverrides = parseSlackSidebarTheme(
    customSidebarRaw !== undefined ? customSidebarRaw : loadSavedCustomSidebarTheme(),
  );
  const mergedTokens: ThemeTokens = sidebarOverrides
    ? { ...preset.tokens, ...sidebarOverrides }
    : preset.tokens;
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = preset.id;
    root.style.colorScheme = preset.colorScheme;
    for (const [key, cssVar] of Object.entries(TOKEN_VAR_MAP) as Array<
      [keyof ThemeTokens, string]
    >) {
      root.style.setProperty(cssVar, mergedTokens[key]);
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preset.id);
    } catch {
      // Ignore storage quota errors.
    }
  }
  return preset.id;
}
