export interface GifItem {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  tags: string[];
  source: "tenor" | "curated";
}

export const GIF_QUICK_CATEGORIES = [
  { id: "", label: "Trending" },
  { id: "lgtm", label: "LGTM" },
  { id: "ship it", label: "Ship it" },
  { id: "congrats", label: "Congrats" },
  { id: "thanks", label: "Thanks" },
  { id: "lol", label: "LOL" },
] as const;

/** Curated workplace-safe GIF fallback catalog used when offline or if Tenor rate-limits. */
export const CURATED_GIFS: ReadonlyArray<GifItem> = [
  {
    id: "curated-ship-it",
    title: "Ship it rocket",
    previewUrl: "https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif",
    url: "https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif",
    tags: ["ship", "launch", "deploy", "rocket", "release"],
    source: "curated",
  },
  {
    id: "curated-lgtm",
    title: "Thumbs up LGTM",
    previewUrl: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
    url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
    tags: ["lgtm", "thumbs", "approve", "ok", "good", "yes"],
    source: "curated",
  },
  {
    id: "curated-congrats",
    title: "Celebration party",
    previewUrl: "https://media.giphy.com/media/g9582DNuQppxC/giphy.gif",
    url: "https://media.giphy.com/media/g9582DNuQppxC/giphy.gif",
    tags: ["congrats", "celebrate", "party", "cheers", "win", "tada"],
    source: "curated",
  },
  {
    id: "curated-applause",
    title: "Standing applause",
    previewUrl: "https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif",
    url: "https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif",
    tags: ["clap", "applause", "congrats", "bravo", "nice", "good"],
    source: "curated",
  },
  {
    id: "curated-thanks",
    title: "Thank you bow",
    previewUrl: "https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/giphy.gif",
    url: "https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/giphy.gif",
    tags: ["thanks", "thank you", "appreciate", "grateful"],
    source: "curated",
  },
  {
    id: "curated-lol",
    title: "Laughing LOL",
    previewUrl: "https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif",
    url: "https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif",
    tags: ["lol", "laugh", "funny", "haha"],
    source: "curated",
  },
  {
    id: "curated-mind-blown",
    title: "Mind blown",
    previewUrl: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif",
    url: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif",
    tags: ["mind blown", "wow", "whoa", "amazing", "ship"],
    source: "curated",
  },
  {
    id: "curated-coffee",
    title: "Morning coffee",
    previewUrl: "https://media.giphy.com/media/3oriO04qxVReM5rJEA/giphy.gif",
    url: "https://media.giphy.com/media/3oriO04qxVReM5rJEA/giphy.gif",
    tags: ["coffee", "morning", "work", "tired"],
    source: "curated",
  },
];

export function filterCuratedGifs(query: string): GifItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...CURATED_GIFS];
  const terms = q.split(/\s+/).filter(Boolean);
  const matched = CURATED_GIFS.filter((g) => {
    const hay = `${g.title} ${g.tags.join(" ")}`.toLowerCase();
    return terms.some((t) => hay.includes(t));
  });
  return matched.length > 0 ? matched : [...CURATED_GIFS];
}

const GIPHY_KEY_STORAGE = "slacklite:giphy-api-key";

interface GiphyImageVariant {
  url?: string;
}

interface GiphyResult {
  id?: string;
  title?: string;
  images?: {
    fixed_width_small?: GiphyImageVariant;
    fixed_height?: GiphyImageVariant;
    original?: GiphyImageVariant;
  };
}

/**
 * Searches Giphy when the user has configured an optional Giphy API key (`slacklite:giphy-api-key`),
 * otherwise returns instant matches from the curated animated GIF catalog with zero network errors.
 */
export async function searchGifs(query: string, signal?: AbortSignal): Promise<GifItem[]> {
  const trimmed = query.trim();
  const apiKey =
    typeof window !== "undefined"
      ? (window.localStorage.getItem(GIPHY_KEY_STORAGE) ?? "").trim()
      : "";

  if (!apiKey) return filterCuratedGifs(trimmed);

  const endpoint = trimmed
    ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(trimmed)}&limit=16&rating=g`
    : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(apiKey)}&limit=16&rating=g`;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    signal?.addEventListener("abort", () => controller.abort(), { once: true });

    const res = await fetch(endpoint, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return filterCuratedGifs(trimmed);

    const data = (await res.json()) as { data?: GiphyResult[] };
    const parsed: GifItem[] = [];
    for (const item of data.data ?? []) {
      const previewUrl = item.images?.fixed_width_small?.url || item.images?.fixed_height?.url;
      const url = item.images?.fixed_height?.url || item.images?.original?.url || previewUrl;
      if (!item.id || !previewUrl || !url) continue;
      parsed.push({
        id: item.id,
        title: item.title || "GIF",
        previewUrl,
        url,
        tags: [],
        source: "tenor",
      });
    }
    return parsed.length > 0 ? parsed : filterCuratedGifs(trimmed);
  } catch {
    return filterCuratedGifs(trimmed);
  }
}

const DIRECT_GIF_URL_RE = /(https?:\/\/[^\s<>|]+\.gif(?:\?[^\s<>|]*)?)/i;
const DIRECT_GIF_TOKEN_RE =
  /<https?:\/\/[^\s<>|]+\.gif(?:\?[^\s<>|]*)?(?:\|[^>]*)?>|https?:\/\/[^\s<>|]+\.gif(?:\?[^\s<>|]*)?/gi;

/** Extracts a direct HTTP(S) `.gif` URL from message text for inline animated playback. */
export function extractDirectGifUrl(text: string): string | null {
  if (!text) return null;
  const cleaned = text.replace(/[\u200B-\u200D\uFEFF]/g, "");
  const match = cleaned.match(DIRECT_GIF_URL_RE);
  return match ? match[1] : null;
}

/** Removes inline `.gif` URL tokens (plain or Slack `<url|label>`) so the GIF renders without raw link text. */
export function stripDirectGifUrl(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(DIRECT_GIF_TOKEN_RE, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** True when the entire message is just a single `.gif` URL (so the raw URL text can be hidden). */
export function isStandaloneGifMessage(text: string): boolean {
  return Boolean(extractDirectGifUrl(text)) && stripDirectGifUrl(text) === "";
}

/** Parses `/giphy <query>` from composer input, returning the trimmed query or null. */
export function parseGiphyCommand(raw: string): string | null {
  const match = raw.trim().match(/^\/giphy(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  return (match[1] ?? "").trim();
}
