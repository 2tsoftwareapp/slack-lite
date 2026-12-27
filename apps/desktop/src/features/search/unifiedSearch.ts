import { normalizeText, type SearchHit } from "@/lib/searchHits";
import type { Conversation, WorkspaceFileItem, WorkspaceUser } from "@/types";

export type SearchEntityTab = "messages" | "files" | "channels" | "people" | "canvases";
export type SearchSortMode = "relevant" | "recent";

const CANVAS_FILETYPES = new Set(["quip", "canvas", "space", "post", "md", "markdown"]);

export function isCanvasFileItem(item: WorkspaceFileItem): boolean {
  const ft = (item.file.filetype ?? "").toLowerCase();
  const mime = (item.file.mimetype ?? "").toLowerCase();
  return CANVAS_FILETYPES.has(ft) || mime.includes("quip") || mime.includes("canvas");
}

/** Accent-insensitive relevance score: exact phrase > prefix > individual token hits. */
export function scoreTokenMatch(haystack: string, rawQuery: string, tokens: string[]): number {
  const norm = normalizeText(haystack);
  if (!norm) return 0;
  const normQ = normalizeText(rawQuery.trim());
  if (!normQ && tokens.length === 0) return 1;

  let score = 0;
  if (normQ && norm.includes(normQ)) {
    score += norm.startsWith(normQ) ? 20 : 12;
  }
  for (const tok of tokens) {
    if (!tok) continue;
    if (norm === tok) score += 15;
    else if (norm.startsWith(tok)) score += 8;
    else if (norm.includes(tok)) score += 4;
  }
  return score;
}

export function sortSearchHits(
  hits: SearchHit[],
  rawQuery: string,
  tokens: string[],
  sortMode: SearchSortMode,
): SearchHit[] {
  if (sortMode === "recent") {
    return [...hits].sort((a, b) => b.message.createdAt - a.message.createdAt);
  }
  return [...hits].sort((a, b) => {
    const aText = `${a.message.text} ${a.message.files.map((f) => f.title || f.name).join(" ")}`;
    const bText = `${b.message.text} ${b.message.files.map((f) => f.title || f.name).join(" ")}`;
    const diff =
      scoreTokenMatch(bText, rawQuery, tokens) - scoreTokenMatch(aText, rawQuery, tokens);
    return diff !== 0 ? diff : b.message.createdAt - a.message.createdAt;
  });
}

export function searchChannelsUnified(
  conversations: Conversation[],
  rawQuery: string,
  tokens: string[],
  sortMode: SearchSortMode,
): Conversation[] {
  const channels = conversations.filter((c) => c.conversationType !== "im");
  const scored = channels
    .map((c) => ({
      item: c,
      score: scoreTokenMatch(`${c.name} ${c.topic ?? ""} ${c.purpose ?? ""}`, rawQuery, tokens),
    }))
    .filter((entry) => entry.score > 0);

  scored.sort((a, b) => {
    if (sortMode === "relevant" && b.score !== a.score) return b.score - a.score;
    return Number(b.item.lastMessageTs ?? 0) - Number(a.item.lastMessageTs ?? 0);
  });
  return scored.map((e) => e.item);
}

export function searchPeopleUnified(
  users: WorkspaceUser[],
  rawQuery: string,
  tokens: string[],
): WorkspaceUser[] {
  const scored = users
    .map((u) => ({
      item: u,
      score: scoreTokenMatch(
        `${u.displayName ?? ""} ${u.realName ?? ""} ${u.username ?? ""}`,
        rawQuery,
        tokens,
      ),
    }))
    .filter((entry) => entry.score > 0);

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.item.displayName || a.item.realName || "").localeCompare(
      b.item.displayName || b.item.realName || "",
    );
  });
  return scored.map((e) => e.item);
}

export function searchFilesUnified(
  files: WorkspaceFileItem[],
  rawQuery: string,
  tokens: string[],
  sortMode: SearchSortMode,
  canvasesOnly: boolean,
): WorkspaceFileItem[] {
  const pool = canvasesOnly ? files.filter(isCanvasFileItem) : files;
  const scored = pool
    .map((f) => ({
      item: f,
      score: scoreTokenMatch(
        `${f.file.title ?? ""} ${f.file.name} ${f.file.textPreview ?? ""} ${f.userName ?? ""}`,
        rawQuery,
        tokens,
      ),
    }))
    .filter((entry) => entry.score > 0);

  scored.sort((a, b) => {
    if (sortMode === "relevant" && b.score !== a.score) return b.score - a.score;
    return b.item.createdAt - a.item.createdAt;
  });
  return scored.map((e) => e.item);
}
