import { describe, expect, test } from "bun:test";
import { decodeA1Cell, excelColLabel } from "./excelCellAddress";

describe("decodeA1Cell", () => {
  test.each([
    ["A1", 0, 0],
    ["Z9", 8, 25],
    ["AA10", 9, 26],
    ["AB12", 11, 27],
    ["XFD1048576", 1048575, 16383],
  ] as const)("decodes %s into zero-based coordinates", (address, r, c) => {
    expect(decodeA1Cell(address)).toEqual({ r, c });
    expect(excelColLabel(c)).toBe(address.replace(/[0-9]+$/, ""));
  });

  test.each(["", "AB0", "12AB", "A1:B2"])("rejects invalid address %s", (address) => {
    expect(() => decodeA1Cell(address)).toThrow("Invalid A1 cell address");
  });
});
