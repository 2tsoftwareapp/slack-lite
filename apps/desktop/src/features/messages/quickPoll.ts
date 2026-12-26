import { z } from "zod";

export const POLL_NUMBER_EMOJIS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
] as const;

export const POLL_KEYCAPS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"] as const;

export type PollEmojiName = (typeof POLL_NUMBER_EMOJIS)[number];

export interface QuickPollOption {
  index: number;
  emojiName: PollEmojiName;
  keycap: string;
  label: string;
}

export interface QuickPoll {
  question: string;
  options: QuickPollOption[];
  allowMultiple: boolean;
}

export const quickPollSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Enter a poll question.")
    .max(200, "Question must be 200 characters or fewer."),
  options: z
    .array(z.string().trim().max(120, "Option must be 120 characters or fewer."))
    .min(2, "Add at least 2 options.")
    .max(POLL_NUMBER_EMOJIS.length, `Maximum ${POLL_NUMBER_EMOJIS.length} options allowed.`)
    .refine((opts) => opts.filter((o) => o.length > 0).length >= 2, {
      message: "Fill in at least 2 options.",
    }),
  allowMultiple: z.boolean(),
});

const EMOJI_SET = new Set<string>(POLL_NUMBER_EMOJIS);
const POLL_HEADER_RE = /^(?:📊|:bar_chart:)\s+\*Poll:\s+(.+?)\*\s*$/;
const POLL_OPTION_RE = /^:([a-z]+):\s+(.+?)\s*$/;

/** Formats a Slack-native poll message that renders cleanly in both Slack Lite and official Slack. */
export function formatQuickPoll(
  question: string,
  rawOptions: string[],
  allowMultiple = false,
): string {
  const cleanQuestion = question.trim().replace(/\*/g, "");
  const cleanOptions = rawOptions
    .map((o) => o.trim())
    .filter(Boolean)
    .slice(0, POLL_NUMBER_EMOJIS.length);

  const footer = allowMultiple
    ? "_Multiple votes allowed · React with the matching number emoji to vote_"
    : "_React with the matching number emoji to vote_";

  return [
    `📊 *Poll: ${cleanQuestion}*`,
    ...cleanOptions.map((opt, idx) => `:${POLL_NUMBER_EMOJIS[idx]}: ${opt}`),
    footer,
  ].join("\n");
}

/** Parses a formatted Slack-native poll message into structured question + options. */
export function parseQuickPoll(text: string): QuickPoll | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return null;

  const headerMatch = lines[0].match(POLL_HEADER_RE);
  if (!headerMatch) return null;

  const options: QuickPollOption[] = [];
  let allowMultiple = false;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("_") && line.endsWith("_")) {
      if (/multiple votes/i.test(line)) allowMultiple = true;
      continue;
    }
    const optMatch = line.match(POLL_OPTION_RE);
    if (!optMatch || !EMOJI_SET.has(optMatch[1])) return null;
    const emojiName = optMatch[1] as PollEmojiName;
    const index = POLL_NUMBER_EMOJIS.indexOf(emojiName);
    options.push({ index, emojiName, keycap: POLL_KEYCAPS[index], label: optMatch[2] });
  }

  if (options.length < 2) return null;
  return { question: headerMatch[1].trim(), options, allowMultiple };
}

/** Parses `/poll "Question?" "Option 1" "Option 2" ...` slash command arguments. */
export function parseSlashPollArgs(
  args: string,
): { question: string; options: string[] } | null {
  const parts: string[] = [];
  const quoteRe = /["“”']([^"“”']+)["“”']/g;
  for (const m of args.matchAll(quoteRe)) {
    const val = m[1].trim();
    if (val) parts.push(val);
  }
  if (parts.length < 3) return null;
  return {
    question: parts[0],
    options: parts.slice(1, POLL_NUMBER_EMOJIS.length + 1),
  };
}
