export interface ParsedSlashCommand {
  command: string;
  args: string;
}

/** Parses a leading `/command [args]` string (returns null for normal messages). */
export function parseSlashCommand(raw: string): ParsedSlashCommand | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\/[a-z][a-z0-9_-]*)(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  return { command: match[1].toLowerCase(), args: (match[2] ?? "").trim() };
}

/** Extracts `<@U123|name>` user IDs from slash command arguments. */
export function extractMentionUserIds(args: string): string[] {
  const ids = new Set<string>();
  for (const m of args.matchAll(/<@([A-Z0-9_]+)(?:\|[^>]+)?>/gi)) {
    ids.add(m[1].toUpperCase());
  }
  return Array.from(ids);
}

/** Parses `/dnd` duration arguments (`30m`, `2h`, `off`, `end`, `45`) into minutes. */
export function parseDndMinutes(args: string): number {
  const lower = args.trim().toLowerCase();
  if (!lower) return 30;
  if (lower === "off" || lower === "end" || lower === "resume" || lower === "0") return 0;
  const hm = lower.match(/^(\d+)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)?$/);
  if (!hm) return 30;
  const n = Number(hm[1]);
  const unit = hm[2] ?? "m";
  return unit.startsWith("h") ? n * 60 : n;
}

/** Parses `/status [:emoji:] [text]` into `{ emoji, text }` (`clear` empties both). */
export function parseStatusArgs(args: string): { emoji: string; text: string } {
  const trimmed = args.trim();
  if (!trimmed || trimmed.toLowerCase() === "clear") return { emoji: "", text: "" };
  const emojiMatch = trimmed.match(/^(:[a-z0-9_+-]+:)\s*([\s\S]*)$/i);
  if (emojiMatch) return { emoji: emojiMatch[1], text: emojiMatch[2].trim() };
  return { emoji: ":speech_balloon:", text: trimmed };
}

/** Splits `/remind [me] <what> <in ... | at ... | tomorrow ...>` into `{ text, time }`. */
export function parseRemindArgs(args: string): { text: string; time: string } | null {
  const cleaned = args.trim().replace(/^me\s+/i, "");
  const timeMatch = cleaned.match(/\s+(in\s+.+|at\s+.+|tomorrow(?:\s+.+)?|today(?:\s+.+)?)$/i);
  if (timeMatch && timeMatch.index !== undefined) {
    const text = cleaned.slice(0, timeMatch.index).trim();
    const time = timeMatch[1].trim();
    if (text && time) return { text, time };
  }
  return null;
}
