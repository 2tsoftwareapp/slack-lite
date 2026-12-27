import { z } from "zod";
import type { ExportArchiveFormat } from "@/types";

export const EXPORT_FORMAT_OPTIONS: ReadonlyArray<{
  id: ExportArchiveFormat;
  label: string;
  ext: string;
  description: string;
}> = [
  {
    id: "markdown",
    label: "Markdown",
    ext: ".md",
    description: "Readable transcript grouped by date",
  },
  {
    id: "json",
    label: "JSON",
    ext: ".json",
    description: "Full structured archive with reactions & files",
  },
  {
    id: "csv",
    label: "CSV",
    ext: ".csv",
    description: "Spreadsheet-ready rows for analysis",
  },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const exportArchiveSchema = z
  .object({
    format: z.enum(["markdown", "json", "csv"]),
    includeThreads: z.boolean(),
    afterDate: z
      .string()
      .refine((v) => v === "" || ISO_DATE_RE.test(v), "Use YYYY-MM-DD format"),
    beforeDate: z
      .string()
      .refine((v) => v === "" || ISO_DATE_RE.test(v), "Use YYYY-MM-DD format"),
  })
  .refine(
    (data) => !data.afterDate || !data.beforeDate || data.afterDate <= data.beforeDate,
    {
      message: "Start date must be on or before end date",
      path: ["beforeDate"],
    },
  );

export type ExportArchiveFormValues = z.infer<typeof exportArchiveSchema>;

/** Converts a local YYYY-MM-DD date string to start/end-of-day Unix seconds. */
export function dateInputToEpochSec(dateStr: string, bound: "start" | "end"): number | null {
  if (!ISO_DATE_RE.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt =
    bound === "start"
      ? new Date(y, m - 1, d, 0, 0, 0, 0)
      : new Date(y, m - 1, d, 23, 59, 59, 999);
  const ms = dt.getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

export function formatExportBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
