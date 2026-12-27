import * as XLSX from "xlsx";
import type { StyledRow, StyledSheet } from "./excelStyleParser";

const MAX_ROWS = 500;
const MAX_COLS = 100;

/** Fallback SheetJS parser for legacy `.xls`, `.csv`, and `.tsv` spreadsheets. */
export function parseWithSheetJsFallback(bytes: Uint8Array): StyledSheet[] {
  const wb = XLSX.read(bytes, { type: "array" });
  return wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    const slice = rawRows.slice(0, MAX_ROWS);
    const colCount = Math.min(
      Math.max(
        slice.reduce((m, r) => Math.max(m, r.length), 1),
        1,
      ),
      MAX_COLS,
    );
    const colWidths = Array.from({ length: colCount }, () => 130);
    const rows: StyledRow[] = slice.map((r, idx) => ({
      rowNum: idx + 1,
      cells: Array.from({ length: colCount }, (_, c) => ({
        text: r[c] == null ? "" : String(r[c]),
        style: idx === 0 ? { fontWeight: 600, backgroundColor: "var(--sl-preview-header-bg)" } : {},
      })),
    }));
    return {
      name,
      colCount,
      colWidths,
      totalWidth: 42 + colCount * 130,
      showGridLines: true,
      rows,
      totalRows: rawRows.length,
      truncated: rawRows.length > MAX_ROWS,
    };
  });
}

export function excelColLabel(index: number): string {
  let n = index + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}
