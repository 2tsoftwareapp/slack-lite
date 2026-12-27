import { describe, expect, test } from "bun:test";
import {
  buildClipFileName,
  formatClipDuration,
  formatClipTranscriptCaption,
  nextPlaybackSpeed,
} from "./mediaClipUtils";

describe("mediaClipUtils", () => {
  test("cycles playback speeds and formats clip durations", () => {
    expect(nextPlaybackSpeed(1)).toBe(1.5);
    expect(nextPlaybackSpeed(1.5)).toBe(2);
    expect(nextPlaybackSpeed(2)).toBe(1);
    expect(formatClipDuration(0)).toBe("0:00");
    expect(formatClipDuration(84)).toBe("1:24");
  });

  test("builds deterministic clip filenames and transcript captions", () => {
    const fixed = new Date(2026, 11, 27, 9, 5, 3);
    expect(buildClipFileName("audio", "audio/webm;codecs=opus", fixed)).toBe(
      "voice-clip-20261227-090503.webm",
    );
    expect(buildClipFileName("video", "video/mp4", fixed)).toBe(
      "video-clip-20261227-090503.mp4",
    );
    expect(formatClipTranscriptCaption("  Ship   today  ")).toBe("Transcript: Ship today");
    expect(formatClipTranscriptCaption("   ")).toBe("");
  });
});
