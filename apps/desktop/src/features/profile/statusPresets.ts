import { z } from "zod";

export type StatusExpiryId = "never" | "30m" | "1h" | "4h" | "today" | "week" | "custom";

export const STATUS_EXPIRY_OPTIONS: ReadonlyArray<{ id: StatusExpiryId; label: string }> = [
  { id: "never", label: "Don't clear" },
  { id: "30m", label: "30 minutes" },
  { id: "1h", label: "1 hour" },
  { id: "4h", label: "4 hours" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "custom", label: "Custom" },
];

export interface StatusSuggestion {
  emoji: string;
  text: string;
  expiry: StatusExpiryId;
}

export const STATUS_SUGGESTIONS: ReadonlyArray<StatusSuggestion> = [
  { emoji: "calendar", text: "In a meeting", expiry: "1h" },
  { emoji: "bus", text: "Commuting", expiry: "30m" },
  { emoji: "face_with_thermometer", text: "Out sick", expiry: "today" },
  { emoji: "palm_tree", text: "Vacationing", expiry: "never" },
  { emoji: "house_with_garden", text: "Working remotely", expiry: "today" },
];

export const MAX_STATUS_TEXT = 100;

export const statusFormSchema = z.object({
  emoji: z.string(),
  text: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length <= MAX_STATUS_TEXT, {
      message: `Status must be ${MAX_STATUS_TEXT} characters or fewer.`,
    }),
  expiry: z.enum(["never", "30m", "1h", "4h", "today", "week", "custom"]),
  customMinutes: z.string(),
});

export type StatusFormValues = z.infer<typeof statusFormSchema>;

/** Returns a unix-seconds expiration for a preset (0 = never expires). */
export function computeStatusExpiration(
  expiry: StatusExpiryId,
  customMinutes: number,
  now = new Date(),
): number {
  const nowSecs = Math.floor(now.getTime() / 1000);
  switch (expiry) {
    case "never":
      return 0;
    case "30m":
      return nowSecs + 30 * 60;
    case "1h":
      return nowSecs + 60 * 60;
    case "4h":
      return nowSecs + 4 * 60 * 60;
    case "today": {
      const end = new Date(now);
      end.setHours(23, 59, 59, 0);
      return Math.floor(end.getTime() / 1000);
    }
    case "week": {
      const end = new Date(now);
      const daysToSunday = (7 - end.getDay()) % 7;
      end.setDate(end.getDate() + daysToSunday);
      end.setHours(23, 59, 59, 0);
      return Math.floor(end.getTime() / 1000);
    }
    case "custom": {
      const mins = Math.floor(customMinutes);
      return Number.isFinite(mins) && mins > 0 ? nowSecs + mins * 60 : 0;
    }
  }
}

/** Normalizes picker output (`name` or `name::skin-tone-N`) into a Slack `:shortcode:`. */
export function toStatusEmojiCode(shortcode: string): string {
  const cleaned = shortcode.trim().replace(/^:+|:+$/g, "");
  return cleaned ? `:${cleaned}:` : "";
}
