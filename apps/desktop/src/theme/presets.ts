export type ThemeId = "aubergine-dark" | "aubergine-light" | "midnight" | "daylight";

export interface ThemeTokens {
  // Global top bar & workspace rail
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

  // Channel sidebar
  sidebarBg: string;
  sidebarBorder: string;
  sidebarText: string;
  sidebarTextMuted: string;
  sidebarHover: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;

  // Message canvas
  canvasBg: string;
  canvasSurface: string;
  canvasElevated: string;
  canvasHover: string;
  canvasBorder: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  // Semantic accents
  accent: string;
  accentHover: string;
  accentFg: string;
  link: string;
  presenceOnline: string;
  presenceWarn: string;
  presenceError: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;

  // Composer & alerts
  composerBg: string;
  composerBorder: string;
  composerFocusBorder: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  dangerMuted: string;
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
  {
    id: "aubergine-dark",
    name: "Aubergine dark",
    description: "Signature Slack plum sidebar paired with a deep charcoal message canvas",
    colorScheme: "dark",
    tokens: {
      topBarBg: "#240E26",
      topBarBorder: "#3B1B3E",
      topBarText: "#E7DCE8",
      topBarSearchBg: "#391C3C",
      topBarSearchHover: "#46234A",

      railBg: "#240E26",
      railBorder: "#3B1B3E",
      railItemBg: "#3C1D3F",
      railItemHover: "#4D2651",
      railActiveRing: "#F4ECF5",

      sidebarBg: "#2F1232",
      sidebarBorder: "#411E45",
      sidebarText: "#E9DFEA",
      sidebarTextMuted: "#B99BBF",
      sidebarHover: "#3E1B42",
      sidebarActiveBg: "#6B2E70",
      sidebarActiveText: "#FAF6FB",

      canvasBg: "#1A1D21",
      canvasSurface: "#1E2227",
      canvasElevated: "#222529",
      canvasHover: "#222529",
      canvasBorder: "#2D3136",

      textPrimary: "#E8E9EA",
      textSecondary: "#D1D2D3",
      textMuted: "#8F9398",

      accent: "#007A5A",
      accentHover: "#148567",
      accentFg: "#F5FAF8",
      link: "#1D9BD1",
      presenceOnline: "#2BAC76",
      presenceWarn: "#E8A230",
      presenceError: "#E01E5A",
      badgeBg: "#25292E",
      badgeBorder: "#383D44",
      badgeText: "#C4C7CB",

      composerBg: "#222529",
      composerBorder: "#3A3E44",
      composerFocusBorder: "#565B63",
      dangerBg: "#2D161E",
      dangerBorder: "#6E273E",
      dangerText: "#FCA5B8",
      dangerMuted: "#D89AAA",
    },
  },
  {
    id: "aubergine-light",
    name: "Aubergine light",
    description: "Classic Slack Aubergine sidebar with a crisp daylight workspace canvas",
    colorScheme: "light",
    tokens: {
      topBarBg: "#350D36",
      topBarBorder: "#4A1B4C",
      topBarText: "#F2E9F3",
      topBarSearchBg: "#4F2352",
      topBarSearchHover: "#5E2B61",

      railBg: "#350D36",
      railBorder: "#4A1B4C",
      railItemBg: "#512254",
      railItemHover: "#632B66",
      railActiveRing: "#F9F4FA",

      sidebarBg: "#3F0E40",
      sidebarBorder: "#522653",
      sidebarText: "#F1E8F2",
      sidebarTextMuted: "#C7ACC9",
      sidebarHover: "#4D1B4F",
      sidebarActiveBg: "#1164A3",
      sidebarActiveText: "#FAFBFD",

      canvasBg: "#FBFBFB",
      canvasSurface: "#F6F6F7",
      canvasElevated: "#F0F1F3",
      canvasHover: "#F3F4F6",
      canvasBorder: "#E1E2E5",

      textPrimary: "#1D1C1D",
      textSecondary: "#373537",
      textMuted: "#616061",

      accent: "#007A5A",
      accentHover: "#148567",
      accentFg: "#F7FCFA",
      link: "#1264A3",
      presenceOnline: "#2BAC76",
      presenceWarn: "#D98A1C",
      presenceError: "#E01E5A",
      badgeBg: "#EFEFF1",
      badgeBorder: "#DCDDE0",
      badgeText: "#4A4A4D",

      composerBg: "#F9F9FA",
      composerBorder: "#C8CACF",
      composerFocusBorder: "#1264A3",
      dangerBg: "#FDF2F5",
      dangerBorder: "#E9A5B8",
      dangerText: "#9E1642",
      dangerMuted: "#7E324B",
    },
  },
  {
    id: "midnight",
    name: "Midnight slate",
    description: "Low-glare neutral dark palette across rail, sidebar, and message timeline",
    colorScheme: "dark",
    tokens: {
      topBarBg: "#121417",
      topBarBorder: "#23272E",
      topBarText: "#E5E7EB",
      topBarSearchBg: "#1D2127",
      topBarSearchHover: "#262B33",

      railBg: "#121417",
      railBorder: "#23272E",
      railItemBg: "#21252C",
      railItemHover: "#2C323B",
      railActiveRing: "#E5E7EB",

      sidebarBg: "#171A1F",
      sidebarBorder: "#262B33",
      sidebarText: "#E3E6EA",
      sidebarTextMuted: "#8F96A0",
      sidebarHover: "#22272F",
      sidebarActiveBg: "#1D4E78",
      sidebarActiveText: "#F5F9FC",

      canvasBg: "#1B1E23",
      canvasSurface: "#1F2329",
      canvasElevated: "#242930",
      canvasHover: "#23282F",
      canvasBorder: "#2D333C",

      textPrimary: "#ECEEF0",
      textSecondary: "#CFD3D8",
      textMuted: "#8B929C",

      accent: "#007A5A",
      accentHover: "#148567",
      accentFg: "#F5FAF8",
      link: "#3BA8DC",
      presenceOnline: "#2BAC76",
      presenceWarn: "#E8A230",
      presenceError: "#E01E5A",
      badgeBg: "#252A32",
      badgeBorder: "#353C47",
      badgeText: "#BFC5CE",

      composerBg: "#22262D",
      composerBorder: "#363D48",
      composerFocusBorder: "#4F5A69",
      dangerBg: "#2B171D",
      dangerBorder: "#6C2B3E",
      dangerText: "#FCA5B8",
      dangerMuted: "#D599A9",
    },
  },
  {
    id: "daylight",
    name: "Daylight clean",
    description: "Soft cool-gray sidebar and bright high-legibility canvas for daytime reading",
    colorScheme: "light",
    tokens: {
      topBarBg: "#ECEFF3",
      topBarBorder: "#D7DCE3",
      topBarText: "#1F2328",
      topBarSearchBg: "#E1E5EC",
      topBarSearchHover: "#D5DBE4",

      railBg: "#E7EBF0",
      railBorder: "#D3D9E1",
      railItemBg: "#D8DEE7",
      railItemHover: "#C9D2DF",
      railActiveRing: "#1264A3",

      sidebarBg: "#F3F5F8",
      sidebarBorder: "#DDE1E8",
      sidebarText: "#1F2328",
      sidebarTextMuted: "#5B6470",
      sidebarHover: "#E7EBF1",
      sidebarActiveBg: "#1264A3",
      sidebarActiveText: "#F7FAFD",

      canvasBg: "#FBFBFB",
      canvasSurface: "#F5F6F8",
      canvasElevated: "#EEF0F3",
      canvasHover: "#F2F4F7",
      canvasBorder: "#E1E4E8",

      textPrimary: "#1D1C1D",
      textSecondary: "#37393D",
      textMuted: "#61666E",

      accent: "#007A5A",
      accentHover: "#148567",
      accentFg: "#F7FCFA",
      link: "#1264A3",
      presenceOnline: "#2BAC76",
      presenceWarn: "#D98A1C",
      presenceError: "#E01E5A",
      badgeBg: "#EAECEF",
      badgeBorder: "#D5D9DF",
      badgeText: "#4B525C",

      composerBg: "#F9FAFB",
      composerBorder: "#C9CFD8",
      composerFocusBorder: "#1264A3",
      dangerBg: "#FDF2F5",
      dangerBorder: "#E9A5B8",
      dangerText: "#9E1642",
      dangerMuted: "#7E324B",
    },
  },
];

export function getThemePreset(id: string | null | undefined): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}
