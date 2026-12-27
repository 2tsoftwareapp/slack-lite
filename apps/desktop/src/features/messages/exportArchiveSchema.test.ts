import { describe, expect, test } from "bun:test";
import {
  dateInputToEpochSec,
  exportArchiveSchema,
  formatExportBytes,
} from "./exportArchiveSchema";

describe("exportArchiveSchema", () => {
  test("validates format, thread flag, and date range ordering", () => {
    expect(
      exportArchiveSchema.safeParse({
        format: "markdown",
        includeThreads: true,
        afterDate: "2026-01-01",
        beforeDate: "2026-06-30",
      }).success,
    ).toBe(true);

    const inverted = exportArchiveSchema.safeParse({
      format: "csv",
      includeThreads: false,
      afterDate: "2026-07-01",
      beforeDate: "2026-06-01",
    });
    expect(inverted.success).toBe(false);
  });

  test("converts date inputs to local start/end-of-day epoch seconds and formats bytes", () => {
    const start = dateInputToEpochSec("2026-06-15", "start");
    const end = dateInputToEpochSec("2026-06-15", "end");
    expect(start).not.toBeNull();
    expect(end).not.toBeNull();
    expect(end! - start!).toBe(86_399);
    expect(dateInputToEpochSec("", "start")).toBeNull();

    expect(formatExportBytes(512)).toBe("512 B");
    expect(formatExportBytes(2048)).toBe("2.0 KB");
  });
});
