import { describe, expect, it } from "bun:test";
import {
  mergeCanvases,
  parseCanvasLines,
  replaceSavedCanvas,
  toggleCanvasTaskLine,
  toggleNthCanvasTask,
} from "./canvasStore";

describe("canvasStore", () => {
  it("parses headings, tasks, bullets, and code lines", () => {
    const md = "# Title\n## Section\n- [ ] Task A\n- [x] Task B\n- Bullet\n```\ncode()\n```";
    const lines = parseCanvasLines(md);
    expect(lines.map((l) => l.kind)).toEqual(["h1", "h2", "task", "task", "bullet", "code"]);
    expect(lines[2].checked).toBe(false);
    expect(lines[3].checked).toBe(true);
  });

  it("toggles checkboxes by line index and by document task index", () => {
    const md = "# Notes\n- [ ] First\n- [x] Second";
    const toggled = toggleCanvasTaskLine(md, 1);
    expect(toggled).toBe("# Notes\n- [x] First\n- [x] Second");
    expect(toggleNthCanvasTask(toggled, 1)).toBe("# Notes\n- [x] First\n- [ ] Second");
  });

  it("merges remote and local canvases preferring remote by id", () => {
    const merged = mergeCanvases(
      [
        {
          id: "F1",
          channelId: "C1",
          title: "Remote",
          markdown: "new",
          updatedAt: 2,
          remoteSynced: true,
        },
      ],
      [
        {
          id: "F1",
          channelId: "C1",
          title: "Stale",
          markdown: "old",
          updatedAt: 1,
          remoteSynced: true,
        },
        {
          id: "L1",
          channelId: "C1",
          title: "Draft",
          markdown: "draft",
          updatedAt: 3,
          remoteSynced: false,
        },
      ],
    );
    expect(merged.map((c) => `${c.id}:${c.title}`)).toEqual(["F1:Remote", "L1:Draft"]);
  });

  it("retains an unsynced edit when Slack returns an older copy of the same canvas", () => {
    const remote = {
      id: "F1",
      channelId: "C1",
      title: "Notes",
      markdown: "Slack copy",
      updatedAt: 2,
      remoteSynced: true,
    };
    const local = { ...remote, markdown: "Unsynced edit", remoteSynced: false };
    expect(mergeCanvases([remote], [local])).toEqual([local]);
  });

  it("replaces a local canvas with its canonical ID after retry succeeds", () => {
    const local = {
      id: "local_canvas_C1",
      channelId: "C1",
      title: "Notes",
      markdown: "Draft",
      updatedAt: 2,
      remoteSynced: false,
    };
    const saved = { ...local, id: "F1", remoteSynced: true };
    const other = { ...saved, id: "F2" };
    expect(replaceSavedCanvas([local, other, saved], local.id, saved)).toEqual([saved, other]);
  });
});
