export type SystemEventKind = "join" | "leave" | "topic" | "purpose" | "pin" | "rename" | "archive";

const PATTERNS: ReadonlyArray<{ kind: SystemEventKind; re: RegExp }> = [
  { kind: "join", re: /\b(?:has joined the channel|joined #[^\s]+)\b/i },
  { kind: "leave", re: /\b(?:has left the channel|left #[^\s]+)\b/i },
  { kind: "topic", re: /\b(?:set the channel topic|cleared the channel topic)\b/i },
  {
    kind: "purpose",
    re: /\b(?:set the channel (?:description|purpose)|cleared the channel (?:description|purpose))\b/i,
  },
  { kind: "pin", re: /\b(?:pinned a message|unpinned a message)\b/i },
  { kind: "rename", re: /\brenamed the channel from\b/i },
  { kind: "archive", re: /\b(?:archived|unarchived) the channel\b/i },
];

/** Classifies Slack system event messages (join/leave/topic/purpose/pin/rename/archive). */
export function classifySystemEvent(text: string): SystemEventKind | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 320 || trimmed.includes("\n")) return null;
  for (const { kind, re } of PATTERNS) {
    if (re.test(trimmed)) return kind;
  }
  return null;
}

/** Formats a Slack timestamp into a concise relative string ("Just now", "5m ago", "2h ago", "3d ago"). */
export function formatRelativeEditTime(ts: string, nowMs: number = Date.now()): string {
  const secs = Number(ts);
  if (!Number.isFinite(secs) || secs <= 0) return "";
  const diffSecs = Math.max(0, Math.floor(nowMs / 1000) - Math.floor(secs));
  if (diffSecs < 60) return "Just now";
  const mins = Math.floor(diffSecs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
