const DISMISSED_KEY = "slacklite:dismissed-unfurls";
const MAX_DISMISSED = 300;

export interface SlackPermalink {
  url: string;
  channelId: string;
  ts: string;
  threadTs: string | null;
}

const SLACK_PERMALINK_RE =
  /https?:\/\/[a-z0-9-]+\.slack\.com\/archives\/([A-Z0-9_]+)\/p(\d{10})(\d{6})([^>\s|]*)/gi;

/** Parses a Slack message permalink (`.../archives/C123/p1700000100123456`) into channel + ts. */
export function parseSlackPermalink(url: string): SlackPermalink | null {
  const m =
    /^https?:\/\/[a-z0-9-]+\.slack\.com\/archives\/([A-Z0-9_]+)\/p(\d{10})(\d{6})(?:\?([^#\s]+))?/i.exec(
      url.trim(),
    );
  if (!m) return null;
  const channelId = m[1].toUpperCase();
  const ts = `${m[2]}.${m[3]}`;
  let threadTs: string | null = null;
  if (m[4]) {
    const params = new URLSearchParams(m[4]);
    const raw = params.get("thread_ts");
    if (raw && /^\d+\.\d+$/.test(raw)) threadTs = raw;
  }
  return { url: url.trim(), channelId, ts, threadTs };
}

/** Extracts up to 3 unique Slack message permalinks from raw Slack mrkdwn message text. */
export function extractSlackPermalinks(text: string): SlackPermalink[] {
  if (!text.includes("slack.com/archives/")) return [];
  const seen = new Set<string>();
  const out: SlackPermalink[] = [];
  for (const match of text.matchAll(SLACK_PERMALINK_RE)) {
    const parsed = parseSlackPermalink(match[0]);
    if (!parsed) continue;
    const key = `${parsed.channelId}:${parsed.ts}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(parsed);
    if (out.length >= 3) break;
  }
  return out;
}

export function formatHostDomain(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function readDismissed(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function isUnfurlDismissed(key: string): boolean {
  return readDismissed().includes(key);
}

export function dismissUnfurlKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const list = readDismissed().filter((k) => k !== key);
    list.push(key);
    if (list.length > MAX_DISMISSED) list.splice(0, list.length - MAX_DISMISSED);
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors.
  }
}
