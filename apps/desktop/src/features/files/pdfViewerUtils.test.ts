import { describe, expect, test } from "bun:test";
import {
  clampPdfPage,
  clampPdfZoom,
  findPdfTextMatches,
  PDF_MAX_ZOOM,
  PDF_MIN_ZOOM,
  rotatePdfDegrees,
  stepPdfZoom,
} from "./pdfViewerUtils";

describe("pdfViewerUtils", () => {
  test("clamps zoom, page numbers, and rotation cleanly", () => {
    expect(clampPdfZoom(0.1)).toBe(PDF_MIN_ZOOM);
    expect(clampPdfZoom(9)).toBe(PDF_MAX_ZOOM);
    expect(stepPdfZoom(1, 1)).toBe(1.25);
    expect(clampPdfPage(0, 5)).toBe(1);
    expect(clampPdfPage(99, 5)).toBe(5);
    expect(rotatePdfDegrees(270, 90)).toBe(0);
    expect(rotatePdfDegrees(0, -90)).toBe(270);
  });

  test("finds case-insensitive matches across pages with counts and snippets", () => {
    const pages = [
      "SlackLite Desktop Architecture overview and SQLite cache.",
      "Quarterly Roadmap: PDF search, zoom, and rotation roadmap.",
    ];
    const hits = findPdfTextMatches(pages, "roadmap");
    expect(hits).toHaveLength(1);
    expect(hits[0].page).toBe(2);
    expect(hits[0].count).toBe(2);
    expect(hits[0].snippet).toContain("Roadmap");
    expect(findPdfTextMatches(pages, "   ")).toEqual([]);
  });
});
