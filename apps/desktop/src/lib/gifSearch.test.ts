import { describe, expect, test } from "bun:test";
import {
  extractDirectGifUrl,
  filterCuratedGifs,
  isStandaloneGifMessage,
  parseGiphyCommand,
  stripDirectGifUrl,
} from "./gifSearch";

describe("gifSearch", () => {
  test("parses /giphy slash command queries", () => {
    expect(parseGiphyCommand("/giphy ship it")).toBe("ship it");
    expect(parseGiphyCommand("/giphy")).toBe("");
    expect(parseGiphyCommand("hello /giphy")).toBeNull();
  });

  test("filters curated fallback GIFs by tag and falls back to full list", () => {
    const lgtm = filterCuratedGifs("lgtm");
    expect(lgtm.some((g) => g.id === "curated-lgtm")).toBe(true);
    expect(filterCuratedGifs("zzzz-no-match").length).toBeGreaterThan(0);
  });

  test("extracts direct HTTPS gif URLs from messages", () => {
    expect(extractDirectGifUrl("https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif")).toBe(
      "https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif",
    );
    expect(extractDirectGifUrl("Check out https://example.com/page")).toBeNull();
    expect(isStandaloneGifMessage("https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif")).toBe(
      true,
    );
    expect(isStandaloneGifMessage("<https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif>")).toBe(
      true,
    );
    expect(
      isStandaloneGifMessage(
        "<https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif|giphy.gif>\u200b",
      ),
    ).toBe(true);
    expect(
      isStandaloneGifMessage("Nice! https://media.giphy.com/media/12R2bKfxceemNq/giphy.gif"),
    ).toBe(false);
    expect(stripDirectGifUrl("https://media.giphy.com/media/111ebonMs90YLu/giphy.gif")).toBe("");
    expect(
      stripDirectGifUrl("<https://media.giphy.com/media/111ebonMs90YLu/giphy.gif|giphy.gif>"),
    ).toBe("");
    expect(stripDirectGifUrl("Nice! https://media.giphy.com/media/111ebonMs90YLu/giphy.gif")).toBe(
      "Nice!",
    );
  });
});
