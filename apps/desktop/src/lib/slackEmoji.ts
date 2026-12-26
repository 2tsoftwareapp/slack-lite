import emojiData from "@emoji-mart/data";

export type EmojiCategoryId =
  | "people"
  | "nature"
  | "foods"
  | "activity"
  | "places"
  | "objects"
  | "symbols"
  | "flags";

export interface EmojiEntry {
  id: string;
  name: string;
  emoji: string;
  skins: string[];
  keywords: string[];
  category: EmojiCategoryId;
}

interface RawEmojiMartEmoji {
  id: string;
  name: string;
  keywords?: string[];
  skins: Array<{ native: string }>;
}

interface RawEmojiMartData {
  categories: Array<{ id: EmojiCategoryId; emojis: string[] }>;
  emojis: Record<string, RawEmojiMartEmoji>;
  aliases: Record<string, string>;
}

const RAW = emojiData as unknown as RawEmojiMartData;
const RECENT_KEY = "slacklite:recent-emojis";
const SKIN_TONE_KEY = "slacklite:emoji-skin-tone";

export const EMOJI_CATEGORY_META: ReadonlyArray<{
  id: EmojiCategoryId;
  label: string;
  icon: string;
}> = [
  { id: "people", label: "Smileys & People", icon: "😀" },
  { id: "nature", label: "Animals & Nature", icon: "🐻" },
  { id: "foods", label: "Food & Drink", icon: "🍔" },
  { id: "activity", label: "Activity", icon: "⚽" },
  { id: "places", label: "Travel & Places", icon: "✈️" },
  { id: "objects", label: "Objects", icon: "💡" },
  { id: "symbols", label: "Symbols", icon: "❤️" },
  { id: "flags", label: "Flags", icon: "🏁" },
];

const BY_ID = new Map<string, EmojiEntry>();
export const EMOJIS_BY_CATEGORY = new Map<EmojiCategoryId, EmojiEntry[]>();
export const ALL_EMOJIS: EmojiEntry[] = [];

for (const cat of RAW.categories) {
  const list: EmojiEntry[] = [];
  for (const id of cat.emojis) {
    const raw = RAW.emojis[id];
    if (!raw || !raw.skins?.length) continue;
    const entry: EmojiEntry = {
      id: raw.id,
      name: raw.name,
      emoji: raw.skins[0].native,
      skins: raw.skins.map((s) => s.native),
      keywords: (raw.keywords ?? []).map((k) => k.toLowerCase()),
      category: cat.id,
    };
    BY_ID.set(entry.id.toLowerCase(), entry);
    list.push(entry);
    ALL_EMOJIS.push(entry);
  }
  EMOJIS_BY_CATEGORY.set(cat.id, list);
}

const ALIASES: Record<string, string> = Object.assign(
  Object.create(null) as Record<string, string>,
  RAW.aliases,
  {
    thumbsup: "+1",
    thumbsdown: "-1",
    pin: "pushpin",
    party_popper: "tada",
    facepalm: "face_palm",
    shrug: "shrug",
  },
);

export const QUICK_REACTIONS = [
  { name: "+1", emoji: "👍" },
  { name: "eyes", emoji: "👀" },
  { name: "white_check_mark", emoji: "✅" },
  { name: "heart", emoji: "❤️" },
  { name: "tada", emoji: "🎉" },
  { name: "joy", emoji: "😂" },
] as const;

export const SKIN_TONE_SWATCHES = ["👋", "👋🏻", "👋🏼", "👋🏽", "👋🏾", "👋🏿"] as const;

function lookupEntry(rawCode: string): EmojiEntry | undefined {
  const lower = rawCode.toLowerCase();
  const direct = BY_ID.get(lower);
  if (direct) return direct;
  const aliased = ALIASES[lower];
  if (aliased) return BY_ID.get(aliased.toLowerCase());
  const alt = lower.includes("-") ? lower.replaceAll("-", "_") : lower.replaceAll("_", "-");
  return BY_ID.get(alt) ?? (ALIASES[alt] ? BY_ID.get(ALIASES[alt].toLowerCase()) : undefined);
}

/**
 * Resolves any standard Slack emoji shortcode (1,870+ emojis, aliases, and ::skin-tone-2..6)
 * into its native Unicode glyph.
 */
export function resolveSlackEmoji(shortcode: string): string | null {
  const cleaned = shortcode.replace(/^:+|:+$/g, "");
  if (!cleaned) return null;
  const [base, modifier] = cleaned.split("::");
  if (!base) return null;
  const entry = lookupEntry(base);
  if (!entry) return null;
  if (modifier) {
    const m = modifier.match(/^skin-tone-([2-6])$/i);
    if (m) {
      const idx = Number(m[1]) - 1;
      if (entry.skins[idx]) return entry.skins[idx];
    }
  }
  return entry.emoji;
}

export function formatReactionLabel(name: string): string {
  return resolveSlackEmoji(name) ?? `:${name}:`;
}

export function applySkinTone(entry: EmojiEntry, toneIndex: number): {
  shortcode: string;
  unicode: string;
} {
  if (toneIndex > 0 && entry.skins[toneIndex]) {
    return {
      shortcode: `${entry.id}::skin-tone-${toneIndex + 1}`,
      unicode: entry.skins[toneIndex],
    };
  }
  return { shortcode: entry.id, unicode: entry.emoji };
}

export function searchSlackEmojis(query: string, limit = 64): EmojiEntry[] {
  const q = query.trim().toLowerCase().replace(/^:/, "");
  if (!q) return ALL_EMOJIS.slice(0, limit);

  const exact: EmojiEntry[] = [];
  const prefix: EmojiEntry[] = [];
  const partial: EmojiEntry[] = [];
  const keyword: EmojiEntry[] = [];

  for (const e of ALL_EMOJIS) {
    if (e.id === q) {
      exact.push(e);
    } else if (e.id.startsWith(q)) {
      prefix.push(e);
    } else if (e.id.includes(q) || e.name.toLowerCase().includes(q)) {
      partial.push(e);
    } else if (e.keywords.some((k) => k.includes(q))) {
      keyword.push(e);
    }
    if (exact.length + prefix.length >= limit && exact.length + prefix.length + partial.length >= limit * 2) {
      break;
    }
  }

  return [...exact, ...prefix, ...partial, ...keyword].slice(0, limit);
}

export function getRecentEmojis(): EmojiEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    return ids.map((id) => lookupEntry(id)).filter((e): e is EmojiEntry => Boolean(e));
  } catch {
    return [];
  }
}

export function recordRecentEmoji(shortcode: string): void {
  if (typeof window === "undefined") return;
  const base = shortcode.replace(/^:+|:+$/g, "").split("::")[0];
  if (!base || !lookupEntry(base)) return;
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const prev: string[] = raw ? JSON.parse(raw) : [];
    const next = [base, ...prev.filter((x) => x !== base)].slice(0, 24);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
}

export function getSavedSkinTone(): number {
  if (typeof window === "undefined") return 0;
  const n = Number(window.localStorage.getItem(SKIN_TONE_KEY));
  return Number.isInteger(n) && n >= 0 && n <= 5 ? n : 0;
}

export function saveSkinTone(index: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SKIN_TONE_KEY, String(index));
  } catch {
    // Ignore storage errors.
  }
}
