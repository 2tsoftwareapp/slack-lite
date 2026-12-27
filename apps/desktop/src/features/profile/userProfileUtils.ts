import { resolveSlackEmoji } from "@/lib/slackEmoji";
import type { UserProfileDetails } from "@/types";

export function resolveProfileDisplayName(
  profile: Partial<UserProfileDetails> | null | undefined,
  fallback?: string,
): string {
  return (
    profile?.displayName ||
    profile?.realName ||
    profile?.username ||
    fallback ||
    profile?.id ||
    "Member"
  );
}

/** Formats a user's live local time from IANA `tz` or UTC `tzOffset` seconds. */
export function formatUserLocalTime(
  tzOffsetSecs: number | null | undefined,
  tz?: string | null,
  now = new Date(),
): string | null {
  if (tz) {
    try {
      const formatted = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: tz,
      }).format(now);
      return `${formatted} local time`;
    } catch {
      // Fall back to offset calculation when IANA timezone string is unsupported.
    }
  }
  if (typeof tzOffsetSecs === "number" && Number.isFinite(tzOffsetSecs)) {
    const shifted = new Date(now.getTime() + tzOffsetSecs * 1000);
    const hours24 = shifted.getUTCHours();
    const mins = String(shifted.getUTCMinutes()).padStart(2, "0");
    const period = hours24 >= 12 ? "PM" : "AM";
    const hours12 = hours24 % 12 || 12;
    return `${hours12}:${mins} ${period} local time`;
  }
  return null;
}

export function formatProfileStatus(
  emoji: string | null | undefined,
  text: string | null | undefined,
): string | null {
  const resolved = emoji ? (resolveSlackEmoji(emoji) ?? emoji) : "";
  const body = (text ?? "").trim();
  const joined = [resolved, body].filter(Boolean).join(" ").trim();
  return joined || null;
}
