import type { CanvasDocument } from "@/types";

const CANVAS_STORAGE_PREFIX = "slacklite:canvas:";
const CANVASES_LIST_PREFIX = "slacklite:canvases:";

function keyOf(workspaceId: string, channelId: string): string {
  return `${CANVAS_STORAGE_PREFIX}${workspaceId}:${channelId}`;
}

function listKeyOf(workspaceId: string, channelId: string): string {
  return `${CANVASES_LIST_PREFIX}${workspaceId}:${channelId}`;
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

export function loadLocalCanvases(workspaceId: string, channelId: string): CanvasDocument[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(listKeyOf(workspaceId, channelId));
    if (raw) {
      const parsed = JSON.parse(raw) as CanvasDocument[];
      if (Array.isArray(parsed)) return parsed;
    }
    const legacy = loadLocalCanvas(workspaceId, channelId);
    return legacy ? [legacy] : [];
  } catch {
    return [];
  }
}

export function saveLocalCanvases(
  workspaceId: string,
  channelId: string,
  docs: CanvasDocument[],
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(listKeyOf(workspaceId, channelId), JSON.stringify(docs));
  } catch {
    // Ignore storage quota errors.
  }
}

export function mergeCanvases(remote: CanvasDocument[], local: CanvasDocument[]): CanvasDocument[] {
  const byId = new Map<string, CanvasDocument>();
  for (const doc of remote) byId.set(doc.id, doc);
  for (const doc of local) {
    if (!doc.remoteSynced || !byId.has(doc.id)) byId.set(doc.id, doc);
  }
  return Array.from(byId.values());
}

export function replaceSavedCanvas(
  docs: CanvasDocument[],
  previousId: string | null,
  saved: CanvasDocument,
): CanvasDocument[] {
  const index = docs.findIndex((doc) => doc.id === previousId || doc.id === saved.id);
  const next = docs.filter((doc) => doc.id !== previousId && doc.id !== saved.id);
  next.splice(index === -1 ? next.length : index, 0, saved);
  return next;
}

export interface CanvasRenderLine {
  kind: "h1" | "h2" | "h3" | "quote" | "task" | "bullet" | "code" | "text" | "empty";
  text: string;
  checked?: boolean;
  lineIndex: number;
}

/** Parses Canvas Markdown into structured lines for quick inspection & testing. */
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
    } else if (trimmed.startsWith("### ")) {
      out.push({ kind: "h3", text: trimmed.slice(4), lineIndex });
    } else if (trimmed.startsWith("## ")) {
      out.push({ kind: "h2", text: trimmed.slice(3), lineIndex });
    } else if (trimmed.startsWith("# ")) {
      out.push({ kind: "h1", text: trimmed.slice(2), lineIndex });
    } else if (trimmed.startsWith("> ")) {
      out.push({ kind: "quote", text: trimmed.slice(2), lineIndex });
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

const TASK_UNCHECKED = /^(\s*[-*]\s+)\[ \](\s+.*)$/;
const TASK_CHECKED = /^(\s*[-*]\s+)\[[xX]\](\s+.*)$/;

/** Toggles a Markdown GFM task checkbox (`- [ ]` <-> `- [x]`) on a specific line index. */
export function toggleCanvasTaskLine(markdown: string, lineIndex: number): string {
  const lines = markdown.split("\n");
  const line = lines[lineIndex];
  if (line == null) return markdown;
  if (TASK_UNCHECKED.test(line)) {
    lines[lineIndex] = line.replace(TASK_UNCHECKED, "$1[x]$2");
  } else if (TASK_CHECKED.test(line)) {
    lines[lineIndex] = line.replace(TASK_CHECKED, "$1[ ]$2");
  }
  return lines.join("\n");
}

/** Toggles the Nth GFM task checkbox in document order (used by ReactMarkdown preview). */
export function toggleNthCanvasTask(markdown: string, taskIndex: number): string {
  const lines = markdown.split("\n");
  let seen = 0;
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (TASK_UNCHECKED.test(lines[i]) || TASK_CHECKED.test(lines[i])) {
      if (seen === taskIndex) {
        return toggleCanvasTaskLine(markdown, i);
      }
      seen++;
    }
  }
  return markdown;
}
