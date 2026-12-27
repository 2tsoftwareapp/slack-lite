import type { CanvasDocument } from "@/types";

const CANVAS_STORAGE_PREFIX = "slacklite:canvas:";

function keyOf(workspaceId: string, channelId: string): string {
  return `${CANVAS_STORAGE_PREFIX}${workspaceId}:${channelId}`;
}

export function loadLocalCanvas(workspaceId: string, channelId: string): CanvasDocument | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(keyOf(workspaceId, channelId));
    if (!raw) return null;
    return JSON.parse(raw) as CanvasDocument;
  } catch {
    return null;
  }
}

export function saveLocalCanvas(workspaceId: string, channelId: string, doc: CanvasDocument): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(keyOf(workspaceId, channelId), JSON.stringify(doc));
  } catch {
    // Ignore storage quota errors.
  }
}

export interface CanvasRenderLine {
  kind: "h1" | "h2" | "task" | "bullet" | "code" | "text" | "empty";
  text: string;
  checked?: boolean;
  lineIndex: number;
}

/** Parses Canvas Markdown into structured lines so checkboxes can be toggled interactively. */
export function parseCanvasLines(markdown: string): CanvasRenderLine[] {
  const rawLines = markdown.split("\n");
  const out: CanvasRenderLine[] = [];
  let inCode = false;

  rawLines.forEach((raw, lineIndex) => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("```")) {
      inCode = !inCode;
      return;
    }
    if (inCode) {
      out.push({ kind: "code", text: raw, lineIndex });
      return;
    }
    if (!trimmed) {
      out.push({ kind: "empty", text: "", lineIndex });
    } else if (trimmed.startsWith("## ")) {
      out.push({ kind: "h2", text: trimmed.slice(3), lineIndex });
    } else if (trimmed.startsWith("# ")) {
      out.push({ kind: "h1", text: trimmed.slice(2), lineIndex });
    } else if (/^[-*]\s+\[([ xX])\]\s+/.test(trimmed)) {
      const m = /^[-*]\s+\[([ xX])\]\s+(.*)$/.exec(trimmed)!;
      out.push({ kind: "task", text: m[2], checked: m[1].toLowerCase() === "x", lineIndex });
    } else if (/^[-*]\s+/.test(trimmed)) {
      out.push({ kind: "bullet", text: trimmed.replace(/^[-*]\s+/, ""), lineIndex });
    } else {
      out.push({ kind: "text", text: raw, lineIndex });
    }
  });
  return out;
}

/** Toggles a Markdown GFM task checkbox (`- [ ]` <-> `- [x]`) on a specific line index. */
export function toggleCanvasTaskLine(markdown: string, lineIndex: number): string {
  const lines = markdown.split("\n");
  const line = lines[lineIndex];
  if (line == null) return markdown;
  if (/^(\s*[-*]\s+)\[ \](\s+.*)$/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[ \](\s+.*)$/, "$1[x]$2");
  } else if (/^(\s*[-*]\s+)\[[xX]\](\s+.*)$/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[[xX]\](\s+.*)$/, "$1[ ]$2");
  }
  return lines.join("\n");
}
