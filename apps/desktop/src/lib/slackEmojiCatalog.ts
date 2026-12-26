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

/**
 * Tiny synchronous fast-path for common Slack emojis (~1 KB) so startup renders
 * immediately without eagerly parsing the full 1,870-emoji dataset.
 */
export const FAST_EMOJIS: Record<string, string | string[]> = {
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
