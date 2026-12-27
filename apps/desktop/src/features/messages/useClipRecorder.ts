import { useEffect, useRef, useState } from "react";
import {
  buildClipFileName,
  type ClipKind,
  pickSupportedRecorderMime,
} from "@/features/files/mediaClipUtils";

export type CaptureSource = "mic" | "camera" | "screen";

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  start: () => void;
  stop: () => void;
}

function createSpeechRecognition(): SpeechRecLike | null {
  const win = window as unknown as Record<string, (new () => SpeechRecLike) | undefined>;
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/** Manages MediaRecorder stream capture, timer, and optional Web Speech live transcription. */
export function useClipRecorder(source: CaptureSource) {
  const [state, setState] = useState<{
    status: "idle" | "recording" | "review";
    elapsedSecs: number;
    error: string | null;
    blobUrl: string | null;
    clipFile: File | null;
    transcript: string;
  }>({
    status: "idle",
    elapsedSecs: 0,
    error: null,
    blobUrl: null,
    clipFile: null,
    transcript: "",
  });

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const speechRef = useRef<SpeechRecLike | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const chunksRef = useRef<Blob[]>([]);

  const stopStreams = () => {
    recorderRef.current = null;
    speechRef.current?.stop();
    speechRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopStreams();
      if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
    };
  }, [state.blobUrl]);

  useEffect(() => {
    if (state.status !== "recording") return;
    const id = window.setInterval(() => {
      setState((p) => ({ ...p, elapsedSecs: p.elapsedSecs + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.status]);

  const start = async () => {
    setState((p) => ({ ...p, error: null }));
    const kind: ClipKind = source === "mic" ? "audio" : "video";
    try {
      if (!navigator.mediaDevices) {
        throw new Error("Media capture is unavailable in this environment.");
      }
      const stream =
        source === "screen"
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia(
              source === "mic" ? { audio: true } : { video: true, audio: true },
            );
      streamRef.current = stream;
      if (liveVideoRef.current && kind === "video") {
        liveVideoRef.current.srcObject = stream;
        void liveVideoRef.current.play();
      }
      const mimeType = pickSupportedRecorderMime(kind);
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const clipFile = new File([blob], buildClipFileName(kind, mimeType), { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        stopStreams();
        setState((p) => ({ ...p, status: "review", blobUrl, clipFile }));
      };
      recorderRef.current = recorder;
      recorder.start(250);

      const speech = createSpeechRecognition();
      if (speech) {
        try {
          speech.continuous = true;
          speech.interimResults = true;
          speech.onresult = (ev) => {
            const text = Array.from(ev.results)
              .map((r) => r[0]?.transcript ?? "")
              .join(" ")
              .trim();
            setState((p) => ({ ...p, transcript: text }));
          };
          speech.start();
          speechRef.current = speech;
        } catch {
          // Live speech recognition is optional.
        }
      }

      setState((p) => ({ ...p, status: "recording", elapsedSecs: 0, error: null }));
    } catch (err) {
      stopStreams();
      const msg = err instanceof Error ? err.message : "Could not access microphone/camera.";
      setState((p) => ({ ...p, status: "idle", error: msg }));
    }
  };

  const stop = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      stopStreams();
      setState((p) => ({ ...p, status: "idle" }));
    }
  };

  const setTranscript = (transcript: string) => setState((p) => ({ ...p, transcript }));

  return { state, liveVideoRef, start, stop, stopStreams, setTranscript };
}
