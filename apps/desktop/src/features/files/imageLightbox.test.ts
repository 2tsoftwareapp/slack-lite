import { describe, expect, test } from "bun:test";
import {
  clampZoom,
  formatZoomPercent,
  LIGHTBOX_MAX_ZOOM,
  LIGHTBOX_MIN_ZOOM,
  rotateDegrees,
  stepZoom,
  wheelZoom,
} from "./imageLightbox";

describe("imageLightbox", () => {
  test("clamps and steps zoom within supported bounds", () => {
    expect(clampZoom(0.05)).toBe(LIGHTBOX_MIN_ZOOM);
    expect(clampZoom(12)).toBe(LIGHTBOX_MAX_ZOOM);
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    expect(formatZoomPercent(1.25)).toBe("125%");
  });

  test("handles mouse wheel and trackpad pinch zoom smoothly", () => {
    expect(wheelZoom(1, -120, false)).toBeGreaterThan(1);
    expect(wheelZoom(1, 120, false)).toBeLessThan(1);
    expect(wheelZoom(1, -20, true)).toBeGreaterThan(1);
    expect(wheelZoom(1, 0, false)).toBe(1);
  });

  test("rotates cleanly in 90-degree increments", () => {
    expect(rotateDegrees(0, 90)).toBe(90);
    expect(rotateDegrees(270, 90)).toBe(0);
    expect(rotateDegrees(0, -90)).toBe(270);
  });
});
