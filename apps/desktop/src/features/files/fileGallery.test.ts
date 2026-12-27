import { describe, expect, test } from "bun:test";
import type { MessageFile } from "@/types";
import { resolveGalleryItems, stepGalleryIndex } from "./fileGallery";

function makeFile(id: string, name: string): MessageFile {
  return {
    id,
    name,
    title: name,
    mimetype: "image/png",
    filetype: "png",
    size: 1024,
    urlPrivate: `https://files.slack.com/${id}`,
    thumbUrl: null,
    textPreview: null,
  };
}

describe("fileGallery", () => {
  test("resolves gallery items, deduplicates by id, and locates active index", () => {
    const a = makeFile("F1", "a.png");
    const b = makeFile("F2", "b.png");
    const c = makeFile("F3", "c.pdf");

    const single = resolveGalleryItems(a);
    expect(single.items).toHaveLength(1);
    expect(single.initialIndex).toBe(0);

    const multi = resolveGalleryItems(b, [a, b, b, c]);
    expect(multi.items.map((f) => f.id)).toEqual(["F1", "F2", "F3"]);
    expect(multi.initialIndex).toBe(1);
  });

  test("wraps gallery navigation cleanly in both directions", () => {
    expect(stepGalleryIndex(0, 1, 3)).toBe(1);
    expect(stepGalleryIndex(2, 1, 3)).toBe(0);
    expect(stepGalleryIndex(0, -1, 3)).toBe(2);
    expect(stepGalleryIndex(0, 1, 1)).toBe(0);
  });
});
