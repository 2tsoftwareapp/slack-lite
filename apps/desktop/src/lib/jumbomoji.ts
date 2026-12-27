import { parseSlackText } from "./slackFormat";

/** Official Slack renders enlarged jumbomoji for messages containing 1–23 emojis and no other text. */
export const MAX_JUMBOMOJI_COUNT = 23;

// Matches a single Unicode emoji grapheme (pictograph + optional VS16/skin tone/ZWJ chain, or regional flag pair, or keycap).
const UNICODE_EMOJI_RE =
  /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

/**
 * Returns true when `rawText` consists solely of 1–23 standard/custom/Unicode emojis
 * (and optional whitespace), matching official Slack's Jumbomoji threshold.
 */
export function isJumbomojiMessage(
  rawText: string,
  customEmojis?: Record<string, string> | null,
): boolean {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.includes("\n")) return false;

  const tokens = parseSlackText(trimmed);
  if (tokens.length === 0) return false;

  let count = 0;
  for (const token of tokens) {
    if (token.type === "emoji") {
      count += 1;
    } else if (token.type === "custom_emoji") {
      if (!customEmojis?.[token.name]) return false;
      count += 1;
    } else if (token.type === "text") {
      const stripped = token.value.replace(UNICODE_EMOJI_RE, (m) => {
        if (m) count += 1;
        return "";
      });
      if (stripped.replace(/\s+/g, "").length > 0) return false;
    } else {
      return false;
    }

    if (count > MAX_JUMBOMOJI_COUNT) return false;
  }

  return count >= 1 && count <= MAX_JUMBOMOJI_COUNT;
}
