import { useEffect, useState } from "react";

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

export const QUICK_REACTIONS = [
  { name: "+1", emoji: "👍" },
  { name: "eyes", emoji: "👀" },
  { name: "white_check_mark", emoji: "✅" },
  { name: "heart", emoji: "❤️" },
  { name: "tada", emoji: "🎉" },
  { name: "joy", emoji: "😂" },
] as const;

export const SKIN_TONE_SWATCHES = ["👋", "👋🏻", "👋🏼", "👋🏽", "👋🏾", "👋🏿"] as const;

// Tiny synchronous fast-path for common Slack emojis (~1 KB) so startup never parses 1,870 emojis
const FAST_EMOJIS: Record<string, string | string[]> = {
  "+1": ["👍", "👍🏻", "👍🏼", "👍🏽", "👍🏾", "👍🏿"],
  thumbsup: ["👍", "👍🏻", "👍🏼", "👍🏽", "👍🏾", "👍🏿"],
  "-1": ["👎", "👎🏻", "👎🏼", "👎🏽", "👎🏾", "👎🏿"],
  thumbsdown: ["👎", "👎🏻", "👎🏼", "👎🏽", "👎🏾", "👎🏿"],
  eyes: "👀",
  white_check_mark: "✅",
  heavy_check_mark: "✔️",
  heart: "❤️",
  tada: "🎉",
  party_popper: "🎉",
  fire: "🔥",
  rocket: "🚀",
  pray: ["🙏", "🙏🏻", "🙏🏼", "🙏🏽", "🙏🏾", "🙏🏿"],
  clap: ["👏", "👏🏻", "👏🏼", "👏🏽", "👏🏾", "👏🏿"],
  raised_hands: ["🙌", "🙌🏻", "🙌🏼", "🙌🏽", "🙌🏾", "🙌🏿"],
  bow: ["🙇", "🙇🏻", "🙇🏼", "🙇🏽", "🙇🏾", "🙇🏿"],
  "100": "💯",
  joy: "😂",
  rofl: "🤣",
  smile: "😄",
  grinning: "😀",
  sweat_smile: "😅",
  slightly_smiling_face: "🙂",
  wink: "😉",
  thinking_face: "🤔",
  sob: "😭",
  sunglasses: "😎",
  clown_face: "🤡",
  wave: "👋",
  ok_hand: "👌",
  muscle: "💪",
  sparkles: "✨",
  star: "⭐",
  bulb: "💡",
  bug: "🐛",
  memo: "📝",
  warning: "⚠️",
  x: "❌",
  red_circle: "🔴",
  large_green_circle: "🟢",
  large_yellow_circle: "🟡",
  jp: "🇯🇵",
  vn: "🇻🇳",
};

const BY_ID = new Map<string, EmojiEntry>();
export const EMOJIS_BY_CATEGORY = new Map<EmojiCategoryId, EmojiEntry[]>();
let allEmojis: EmojiEntry[] = [];
let aliases: Record<string, string> = Object.create(null);
let fullLoaded = false;
let loadPromise: Promise<void> | null = null;
const readyListeners = new Set<() => void>();

export function isFullEmojiLoaded(): boolean {
  return fullLoaded;
}

export function ensureFullEmojiData(): Promise<void> {
  if (fullLoaded) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = import("@emoji-mart/data").then((mod) => {
    const raw = (mod.default ?? mod) as unknown as RawEmojiMartData;
    const listAll: EmojiEntry[] = [];
    for (const cat of raw.categories) {
      const catList: EmojiEntry[] = [];
      for (const id of cat.emojis) {
        const item = raw.emojis[id];
        if (!item?.skins?.length) continue;
        const entry: EmojiEntry = {
          id: item.id,
          name: item.name,
          emoji: item.skins[0].native,
          skins: item.skins.map((s) => s.native),
          keywords: (item.keywords ?? []).map((k) => k.toLowerCase()),
          category: cat.id,
        };
        BY_ID.set(entry.id.toLowerCase(), entry);
        catList.push(entry);
        listAll.push(entry);
      }
      EMOJIS_BY_CATEGORY.set(cat.id, catList);
    }
    allEmojis = listAll;
    aliases = Object.assign(Object.create(null) as Record<string, string>, raw.aliases, {
      thumbsup: "+1",
      thumbsdown: "-1",
      pin: "pushpin",
      party_popper: "tada",
      facepalm: "face_palm",
    });
    fullLoaded = true;
    for (const fn of readyListeners) fn();
    readyListeners.clear();
  });

  return loadPromise;
}

export function useFullEmojiReady(eager = false): boolean {
  const [ready, setReady] = useState(fullLoaded);
  useEffect(() => {
    if (fullLoaded) {
      setReady(true);
      return;
    }
    const onReady = () => setReady(true);
    readyListeners.add(onReady);
    if (eager) void ensureFullEmojiData();
    return () => {
      readyListeners.delete(onReady);
    };
  }, [eager]);
  return ready;
}

function lookupEntry(rawCode: string): EmojiEntry | undefined {
  const lower = rawCode.toLowerCase();
  const direct = BY_ID.get(lower);
  if (direct) return direct;
  const aliased = aliases[lower];
  if (aliased) return BY_ID.get(aliased.toLowerCase());
  const alt = lower.includes("-") ? lower.replaceAll("-", "_") : lower.replaceAll("_", "-");
  return BY_ID.get(alt) ?? (aliases[alt] ? BY_ID.get(aliases[alt].toLowerCase()) : undefined);
}

export function resolveSlackEmoji(shortcode: string): string | null {
  const cleaned = shortcode.replace(/^:+|:+$/g, "");
  if (!cleaned) return null;
  const [base, modifier] = cleaned.split("::");
  if (!base) return null;
  const skinIdx = modifier?.match(/^skin-tone-([2-6])$/i) ? Number(modifier.slice(-1)) - 1 : 0;

  if (!fullLoaded) {
    const fast = FAST_EMOJIS[base.toLowerCase()];
    if (fast) {
      return Array.isArray(fast) ? (fast[skinIdx] ?? fast[0]) : fast;
    }
    return null;
  }

  const entry = lookupEntry(base);
  if (!entry) return null;
  return skinIdx > 0 && entry.skins[skinIdx] ? entry.skins[skinIdx] : entry.emoji;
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
  if (!fullLoaded) {
    return Object.entries(FAST_EMOJIS)
      .filter(([id]) => !q || id.includes(q))
      .slice(0, limit)
      .map(([id, val]) => ({
        id,
        name: id,
        emoji: Array.isArray(val) ? val[0] : val,
        skins: Array.isArray(val) ? val : [val],
        keywords: [],
        category: "people" as const,
      }));
  }
  if (!q) return allEmojis.slice(0, limit);

  const exact: EmojiEntry[] = [];
  const prefix: EmojiEntry[] = [];
  const partial: EmojiEntry[] = [];
  const keyword: EmojiEntry[] = [];

  for (const e of allEmojis) {
    if (e.id === q) exact.push(e);
    else if (e.id.startsWith(q)) prefix.push(e);
    else if (e.id.includes(q) || e.name.toLowerCase().includes(q)) partial.push(e);
    else if (e.keywords.some((k) => k.includes(q))) keyword.push(e);
    if (exact.length + prefix.length >= limit && exact.length + prefix.length + partial.length >= limit * 2) {
      break;
    }
  }
  return [...exact, ...prefix, ...partial, ...keyword].slice(0, limit);
}

export function getRecentEmojis(): EmojiEntry[] {
  if (typeof window === "undefined" || !fullLoaded) return [];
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
  if (!base) return;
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
