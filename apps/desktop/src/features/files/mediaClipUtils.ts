export const CLIP_PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
export type ClipPlaybackSpeed = (typeof CLIP_PLAYBACK_SPEEDS)[number];
export type ClipKind = "audio" | "video";

export function nextPlaybackSpeed(current: ClipPlaybackSpeed): ClipPlaybackSpeed {
  const idx = CLIP_PLAYBACK_SPEEDS.indexOf(current);
  return CLIP_PLAYBACK_SPEEDS[(idx + 1) % CLIP_PLAYBACK_SPEEDS.length];
}

export function formatClipDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function buildClipFileName(kind: ClipKind, mimeType: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const ext = mimeType.includes("mp4") ? (kind === "audio" ? "m4a" : "mp4") : "webm";
  return `${kind === "audio" ? "voice" : "video"}-clip-${stamp}.${ext}`;
}

export function pickSupportedRecorderMime(kind: ClipKind): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return kind === "audio" ? "audio/webm" : "video/webm";
  }
  const candidates =
    kind === "audio"
      ? ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
      : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  return (
    candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? candidates[candidates.length - 1]
  );
}

export function formatClipTranscriptCaption(transcript: string): string {
  const cleaned = transcript.trim().replace(/\s+/g, " ");
  return cleaned ? `Transcript: ${cleaned}` : "";
}
