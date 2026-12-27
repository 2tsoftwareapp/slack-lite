import { describe, expect, test } from "bun:test";
import { getShellWidthBudget } from "./useShellWidthBudget";

describe("shell conversation width budget", () => {
  test.each([
    [900, 232, 240, false],
    [1280, 260, 592, false],
    [1600, 260, 912, true],
  ] as const)(
    "budgets auxiliary panes at %ipx",
    (windowWidth, sidebar, auxiliaryMaxWidth, showSplit) => {
      const rowWidth = windowWidth - 68 - sidebar;

      expect(getShellWidthBudget(rowWidth, true)).toEqual({ auxiliaryMaxWidth, showSplit });
      expect(getShellWidthBudget(rowWidth, false)).toEqual({ auxiliaryMaxWidth, showSplit: true });
    },
  );

  test("docks both panes at their combined default width and reserves the main pane", () => {
    expect(getShellWidthBudget(1199, true)).toEqual({ auxiliaryMaxWidth: 839, showSplit: false });
    expect(getShellWidthBudget(1200, true)).toEqual({ auxiliaryMaxWidth: 840, showSplit: true });
    expect(getShellWidthBudget(320, true).auxiliaryMaxWidth).toBe(0);
  });
});
