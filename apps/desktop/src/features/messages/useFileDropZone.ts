import { useEffect, useEffectEvent, useRef, useState, type DragEvent } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { tauriApi } from "@/services/tauri";

function guessMimeFromName(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    case "pdf":
      return "application/pdf";
    case "md":
      return "text/markdown";
    case "txt":
      return "text/plain";
    default:
      return "application/octet-stream";
  }
}

/**
 * Handles both native Tauri 2 OS file drops (Finder / Explorer -> window)
 * and HTML5 file drag-and-drop across the entire chat pane.
 */
export function useFileDropZone(enabled: boolean, onFiles: (files: File[]) => void) {
  const [draggingFiles, setDraggingFiles] = useState(false);
  const depthRef = useRef(0);
  const deliverFiles = useEffectEvent(onFiles);

  // Native Tauri 2 OS drag-drop listener (Finder / Explorer drops onto the WebView).
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let unlisten: (() => void) | null = null;

    const attach = async () => {
      try {
        const fn = await getCurrentWebview().onDragDropEvent(async (event) => {
          const payload = event.payload;
          if (payload.type === "enter" || payload.type === "over") {
            setDraggingFiles(true);
          } else if (payload.type === "leave") {
            setDraggingFiles(false);
          } else if (payload.type === "drop") {
            setDraggingFiles(false);
            const dropped: File[] = [];
            for (const filePath of payload.paths.slice(0, 10)) {
              try {
                const res = await tauriApi.readLocalFileForUpload(filePath);
                const bytes = new Uint8Array(res.bytes);
                dropped.push(
                  new File([bytes], res.name, { type: guessMimeFromName(res.name) }),
                );
              } catch {
                // Skip unreadable paths or folders.
              }
            }
            if (dropped.length > 0) deliverFiles(dropped);
          }
        });
        if (cancelled) fn();
        else unlisten = fn;
      } catch {
        // Non-Tauri browser preview: HTML5 drag-drop handlers below cover it.
      }
    };

    void attach();
    return () => {
      cancelled = true;
      if (unlisten) unlisten();
    };
  }, [enabled]);

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  const dragHandlers = {
    onDragEnter: (e: DragEvent) => {
      if (!enabled || !hasFiles(e)) return;
      e.preventDefault();
      depthRef.current += 1;
      setDraggingFiles(true);
    },
    onDragOver: (e: DragEvent) => {
      if (!enabled || !hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: (e: DragEvent) => {
      if (!enabled || !hasFiles(e)) return;
      depthRef.current = Math.max(0, depthRef.current - 1);
      if (depthRef.current === 0) setDraggingFiles(false);
    },
    onDrop: (e: DragEvent) => {
      if (!enabled || !hasFiles(e)) return;
      e.preventDefault();
      depthRef.current = 0;
      setDraggingFiles(false);
      const list = Array.from(e.dataTransfer.files);
      if (list.length > 0) deliverFiles(list);
    },
  };

  return { draggingFiles, dragHandlers };
}
