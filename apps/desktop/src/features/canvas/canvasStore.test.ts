import { describe, expect, test } from "bun:test";
import { parseCanvasLines, toggleCanvasTaskLine } from "./canvasStore";

describe("canvasStore", () => {
  test("parses headings, task checklists, bullets, and code lines", () => {
    const md = "# Release Plan\n## Goals\n- [ ] Build dmg\n- [x] Run tests\n- Note";
    const lines = parseCanvasLines(md);
    expect(lines.map((l) => l.kind)).toEqual(["h1", "h2", "task", "task", "bullet"]);
    expect(lines[2].checked).toBe(false);
    expect(lines[3].checked).toBe(true);
  });

  test("toggles GFM task checkboxes cleanly in both directions", () => {
    const md = "# Tasks\n- [ ] First\n- [x] Second";
    const toggled = toggleCanvasTaskLine(md, 1);
    expect(toggled).toBe("# Tasks\n- [x] First\n- [x] Second");
    expect(toggleCanvasTaskLine(toggled, 2)).toBe("# Tasks\n- [x] First\n- [ ] Second");
  });
});
