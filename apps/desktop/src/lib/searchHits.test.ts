import { describe, expect, test } from "bun:test";
import type { Message } from "@/types";
import {
  filterHits,
  highlightSegments,
  isArchived,
  mergeSearchHits,
  snippetAround,
  tokenizeQuery,
} from "./searchHits";

const NOW = Date.parse("2026-12-26T00:00:00Z");
const msg = (channelId: string, ts: string, text = ""): Message => ({
  workspaceId: "T1",
  channelId,
  ts,
  userId: null,
  userName: null,
  avatarUrl: null,
  text,
  threadTs: null,
  replyCount: 0,
  editedTs: null,
  deleted: false,
  reactions: [],
  files: [],
  attachments: [],
  createdAt: 0,
});

describe("search hits", () => {
  test("tokenizeQuery ignores Slack operators and folds accents", () => {
    expect(tokenizeQuery('in:#dev Trương "Họp"  trương')).toEqual(["truong", "hop"]);
  });

  test("isArchived flags messages older than 90 days", () => {
    const old = String(NOW / 1000 - 100 * 86_400);
    const fresh = String(NOW / 1000 - 10 * 86_400);
    expect(isArchived(old, NOW)).toBe(true);
    expect(isArchived(fresh, NOW)).toBe(false);
  });

  test("mergeSearchHits dedupes, labels sources and sorts newest first", () => {
    const oldTs = String(NOW / 1000 - 200 * 86_400);
    const newTs = String(NOW / 1000 - 1 * 86_400);
    const hits = mergeSearchHits(
      [msg("C1", oldTs), msg("C1", newTs)],
      [msg("C1", newTs), msg("C2", "1900000000.1")],
      NOW,
    );
    expect(hits.map((h) => h.source)).toEqual(["slack", "both", "local"]);
    // official = from Slack (even if also cached), archive = local-only and > 90 days old.
    expect(hits.map((h) => h.kind)).toEqual(["official", "official", "archive"]);
    expect(filterHits(hits, "official")).toHaveLength(2);
    expect(filterHits(hits, "archive")).toHaveLength(1);
    expect(filterHits(hits, "local")).toHaveLength(0);
    expect(filterHits(hits, "all")).toHaveLength(3);
  });

  test("highlightSegments matches accent-insensitively", () => {
    const segs = highlightSegments("Họp triển khai", ["hop", "khai"]);
    expect(segs.filter((s) => s.match).map((s) => s.text)).toEqual(["Họp", "khai"]);
  });

  test("snippetAround keeps the first match visible in long text", () => {
    const text = `${"lorem ipsum ".repeat(30)}needle ${"dolor ".repeat(30)}`;
    const snippet = snippetAround(text, ["needle"], 80);
    expect(snippet).toContain("needle");
    expect(snippet.startsWith("…")).toBe(true);
    expect(snippetAround("short text", ["short"])).toBe("short text");
  });
});
