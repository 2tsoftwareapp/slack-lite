export interface EmojiEntry {
  name: string;
  emoji: string;
  category: "frequently" | "smileys" | "gestures" | "objects" | "symbols";
}

export const ALL_BUILTIN_EMOJIS: ReadonlyArray<EmojiEntry> = [
  // Frequently used / quick reactions
  { name: "+1", emoji: "👍", category: "frequently" },
  { name: "-1", emoji: "👎", category: "frequently" },
  { name: "white_check_mark", emoji: "✅", category: "frequently" },
  { name: "eyes", emoji: "👀", category: "frequently" },
  { name: "raised_hands", emoji: "🙌", category: "frequently" },
  { name: "tada", emoji: "🎉", category: "frequently" },
  { name: "fire", emoji: "🔥", category: "frequently" },
  { name: "heart", emoji: "❤️", category: "frequently" },
  { name: "rocket", emoji: "🚀", category: "frequently" },
  { name: "pray", emoji: "🙏", category: "frequently" },
  { name: "clap", emoji: "👏", category: "frequently" },
  { name: "100", emoji: "💯", category: "frequently" },
  // Smileys
  { name: "grinning", emoji: "😀", category: "smileys" },
  { name: "smile", emoji: "😄", category: "smileys" },
  { name: "grin", emoji: "😁", category: "smileys" },
  { name: "laughing", emoji: "😆", category: "smileys" },
  { name: "sweat_smile", emoji: "😅", category: "smileys" },
  { name: "joy", emoji: "😂", category: "smileys" },
  { name: "rofl", emoji: "🤣", category: "smileys" },
  { name: "slightly_smiling_face", emoji: "🙂", category: "smileys" },
  { name: "wink", emoji: "😉", category: "smileys" },
  { name: "blush", emoji: "😊", category: "smileys" },
  { name: "heart_eyes", emoji: "😍", category: "smileys" },
  { name: "star_struck", emoji: "🤩", category: "smileys" },
  { name: "thinking_face", emoji: "🤔", category: "smileys" },
  { name: "neutral_face", emoji: "😐", category: "smileys" },
  { name: "confused", emoji: "😕", category: "smileys" },
  { name: "cry", emoji: "😢", category: "smileys" },
  { name: "sob", emoji: "😭", category: "smileys" },
  { name: "scream", emoji: "😱", category: "smileys" },
  { name: "angry", emoji: "😠", category: "smileys" },
  { name: "sunglasses", emoji: "😎", category: "smileys" },
  { name: "partying_face", emoji: "🥳", category: "smileys" },
  { name: "exploding_head", emoji: "🤯", category: "smileys" },
  { name: "dizzy_face", emoji: "😵", category: "smileys" },
  { name: "clown_face", emoji: "🤡", category: "smileys" },
  { name: "skull", emoji: "💀", category: "smileys" },
  // Gestures & people
  { name: "wave", emoji: "👋", category: "gestures" },
  { name: "ok_hand", emoji: "👌", category: "gestures" },
  { name: "v", emoji: "✌️", category: "gestures" },
  { name: "muscle", emoji: "💪", category: "gestures" },
  { name: "point_right", emoji: "👉", category: "gestures" },
  { name: "point_up", emoji: "☝️", category: "gestures" },
  { name: "handshake", emoji: "🤝", category: "gestures" },
  { name: "shrug", emoji: "🤷", category: "gestures" },
  { name: "facepalm", emoji: "🤦", category: "gestures" },
  // Objects & work
  { name: "sparkles", emoji: "✨", category: "objects" },
  { name: "star", emoji: "⭐", category: "objects" },
  { name: "zap", emoji: "⚡", category: "objects" },
  { name: "bulb", emoji: "💡", category: "objects" },
  { name: "bug", emoji: "🐛", category: "objects" },
  { name: "memo", emoji: "📝", category: "objects" },
  { name: "wrench", emoji: "🔧", category: "objects" },
  { name: "hammer", emoji: "🔨", category: "objects" },
  { name: "lock", emoji: "🔒", category: "objects" },
  { name: "key", emoji: "🔑", category: "objects" },
  { name: "link", emoji: "🔗", category: "objects" },
  { name: "pushpin", emoji: "📌", category: "objects" },
  { name: "bell", emoji: "🔔", category: "objects" },
  { name: "speech_balloon", emoji: "💬", category: "objects" },
  { name: "coffee", emoji: "☕", category: "objects" },
  { name: "beer", emoji: "🍺", category: "objects" },
  { name: "trophy", emoji: "🏆", category: "objects" },
  { name: "calendar", emoji: "📅", category: "objects" },
  // Symbols
  { name: "heavy_check_mark", emoji: "✔️", category: "symbols" },
  { name: "x", emoji: "❌", category: "symbols" },
  { name: "warning", emoji: "⚠️", category: "symbols" },
  { name: "question", emoji: "❓", category: "symbols" },
  { name: "exclamation", emoji: "❗", category: "symbols" },
  { name: "red_circle", emoji: "🔴", category: "symbols" },
  { name: "large_green_circle", emoji: "🟢", category: "symbols" },
  { name: "large_yellow_circle", emoji: "🟡", category: "symbols" },
];

const EMOJI_ALIASES: Record<string, string> = {
  thumbsup: "👍",
  thumbsdown: "👎",
  pin: "📌",
  party_popper: "🎉",
};

const EMOJI_MAP: Record<string, string> = Object.assign(
  Object.create(null) as Record<string, string>,
  EMOJI_ALIASES,
  Object.fromEntries(ALL_BUILTIN_EMOJIS.map((e) => [e.name, e.emoji])),
);

export const QUICK_REACTIONS = [
  { name: "+1", emoji: "👍" },
  { name: "eyes", emoji: "👀" },
  { name: "white_check_mark", emoji: "✅" },
  { name: "heart", emoji: "❤️" },
  { name: "tada", emoji: "🎉" },
  { name: "joy", emoji: "😂" },
] as const;

export function resolveSlackEmoji(shortcode: string): string | null {
  const base = shortcode.replace(/^:+|:+$/g, "").split("::")[0]?.toLowerCase();
  if (!base) return null;
  return EMOJI_MAP[base] ?? null;
}

export function formatReactionLabel(name: string): string {
  return resolveSlackEmoji(name) ?? `:${name}:`;
}
