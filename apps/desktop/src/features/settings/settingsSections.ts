export const settingsSections = [
  {
    id: "appearance",
    title: "Appearance & Display",
    description:
      "Personalize your theme, zoom, clock format, message layout, language, and accessibility.",
    keywords: [
      "color",
      "dark mode",
      "os sync",
      "auto",
      "zoom",
      "clock",
      "12h",
      "24h",
      "hex",
      "sidebar",
      "density",
      "cozy",
      "compact",
      "contrast",
      "motion",
    ],
  },
  {
    id: "notifications",
    title: "Notifications & Tray",
    description: "Choose when Slack Lite alerts you and how it behaves in the system tray.",
    keywords: ["dnd", "do not disturb", "keywords", "mute", "sound", "autostart", "badge"],
  },
  {
    id: "messages",
    title: "Messages & Emoji",
    description: "Set your writing shortcuts, quick reactions, skin tone, and custom emoji.",
    keywords: ["composer", "enter", "send", "reaction", "upload", "alias"],
  },
  {
    id: "ai",
    title: "AI & Catch-Up",
    description: "Control how AI summarizes unread conversations.",
    keywords: ["summary", "summaries", "model", "unread"],
  },
  {
    id: "workspaces",
    title: "Workspaces & Sessions",
    description: "Review connected workspaces and manage their sessions.",
    keywords: ["account", "connection", "sign in", "disconnect", "reauthenticate"],
  },
  {
    id: "system",
    title: "System & Diagnostics",
    description: "Manage local storage, inspect runtime usage, and check for app updates.",
    keywords: ["cache", "sqlite", "memory", "rss", "installer", "deep link", "slack://"],
  },
] as const;

export type SettingsSection = (typeof settingsSections)[number];
export type SettingsSectionId = SettingsSection["id"];

export function filterSettingsSections(query: string): readonly SettingsSection[] {
  const term = query.trim().toLowerCase();
  if (!term) return settingsSections;

  return settingsSections.filter(({ title, description, keywords }) =>
    [title, description, ...keywords].some((text) => text.toLowerCase().includes(term)),
  );
}

export function resolveSettingsSection(value: string | null): SettingsSectionId {
  return settingsSections.find(({ id }) => id === value)?.id ?? "appearance";
}
