import { z } from "zod";

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_AVATAR_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
] as const;

export const COMMON_TIMEZONES: ReadonlyArray<{ id: string; label: string }> = [
  { id: "UTC", label: "UTC (Coordinated Universal Time)" },
  { id: "America/Los_Angeles", label: "America/Los_Angeles (Pacific)" },
  { id: "America/Denver", label: "America/Denver (Mountain)" },
  { id: "America/Chicago", label: "America/Chicago (Central)" },
  { id: "America/New_York", label: "America/New_York (Eastern)" },
  { id: "Europe/London", label: "Europe/London (GMT/BST)" },
  { id: "Europe/Berlin", label: "Europe/Berlin (CET/CEST)" },
  { id: "Asia/Dubai", label: "Asia/Dubai (GST)" },
  { id: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { id: "Asia/Ho_Chi_Minh", label: "Asia/Ho_Chi_Minh (ICT)" },
  { id: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { id: "Asia/Tokyo", label: "Asia/Tokyo (JST)" },
  { id: "Australia/Sydney", label: "Australia/Sydney (AEST/AEDT)" },
];

export function buildTimezoneOptions(
  currentTz?: string | null,
): Array<{ id: string; label: string }> {
  const list = [...COMMON_TIMEZONES];
  const localTz =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : null;
  for (const extra of [currentTz, localTz]) {
    if (extra && !list.some((item) => item.id === extra)) {
      list.unshift({ id: extra, label: extra });
    }
  }
  return list;
}

export const editProfileSchema = z.object({
  displayName: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= 1 && v.length <= 80, {
      message: "Display name must be between 1 and 80 characters.",
    }),
  title: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length <= 120, {
      message: "Title must be 120 characters or fewer.",
    }),
  pronouns: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length <= 50, {
      message: "Pronouns must be 50 characters or fewer.",
    }),
  tz: z.string(),
});
