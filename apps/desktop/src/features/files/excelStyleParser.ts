import ExcelJS from "exceljs";
import type { CSSProperties } from "react";
import { decodeA1Cell } from "./excelCellAddress";
import {
  extractWorkbookTheme,
  type RawExcelColor,
  resolveBorderSide,
  resolveColor,
} from "./excelColorPalette";

export interface StyledCell {
  text: string;
  hyperlink?: string;
  rowSpan?: number;
  colSpan?: number;
  hidden?: boolean;
  wrapText?: boolean;
  style: CSSProperties;
}

export interface StyledRow {
  rowNum: number;
  height?: number;
  cells: StyledCell[];
}

export interface StyledSheet {
  name: string;
  colCount: number;
  colWidths: number[];
  totalWidth: number;
  showGridLines: boolean;
  rows: StyledRow[];
  totalRows: number;
  truncated: boolean;
}

const MAX_ROWS = 500;
const MAX_COLS = 100;

function formatCellValue(cell: ExcelJS.Cell): { text: string; hyperlink?: string } {
  const { value: val, numFmt } = cell;
  if (val == null) return { text: "" };
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return { text: val.richText.map((r) => r.text).join("") };
    }
    if ("hyperlink" in val && typeof val.hyperlink === "string") {
      return {
        text: "text" in val && typeof val.text === "string" ? val.text : val.hyperlink,
        hyperlink: val.hyperlink,
      };
    }
    if ("result" in val) {
      const r = val.result;
      if (r == null) return { text: "" };
      if (r instanceof Date) return { text: r.toLocaleDateString() };
      return { text: String(r) };
    }
    if (val instanceof Date) return { text: val.toLocaleDateString() };
  }
  if (typeof val === "number" && numFmt?.includes("%")) {
    return { text: `${(val * 100).toFixed(numFmt.includes(".") ? 1 : 0)}%` };
  }
  return { text: cell.text || String(val) };
}

const borderProperties = [
  ["top", "borderTop"],
  ["right", "borderRight"],
  ["bottom", "borderBottom"],
  ["left", "borderLeft"],
] as const;

function extractCellStyle(cell: ExcelJS.Cell, theme: string[]) {
  const style: CSSProperties = {};
  const { font, fill, alignment, border } = cell;

  if (font) {
    if (font.name) style.fontFamily = `"${font.name}", system-ui, sans-serif`;
    if (font.bold) style.fontWeight = 700;
    if (font.italic) style.fontStyle = "italic";
    const dec: string[] = [];
    if (font.underline) dec.push("underline");
    if (font.strike) dec.push("line-through");
    if (dec.length) style.textDecoration = dec.join(" ");
    if (font.size) style.fontSize = `${Math.max(7, Math.min(36, font.size))}pt`;
    const fg = resolveColor(font.color as RawExcelColor, theme);
    if (fg) style.color = fg;
  }

  if (fill?.type === "pattern" && fill.pattern && fill.pattern !== "none") {
    style.backgroundColor =
      resolveColor(fill.fgColor as RawExcelColor, theme) ??
      resolveColor(fill.bgColor as RawExcelColor, theme);
  } else if (fill?.type === "gradient") {
    style.backgroundColor = resolveColor(fill.stops?.[0]?.color as RawExcelColor, theme);
  }

  const { horizontal, vertical, indent, wrapText = false } = alignment ?? {};
  if (
    horizontal === "center" ||
    horizontal === "right" ||
    horizontal === "left" ||
    horizontal === "justify"
  ) {
    style.textAlign = horizontal;
  }
  if (vertical === "top" || vertical === "middle" || vertical === "bottom") {
    style.verticalAlign = vertical;
  }
  if (indent && indent > 0) style.paddingLeft = `${4 + indent * 10}px`;
  if (wrapText) {
    style.whiteSpace = "pre-wrap";
    style.overflowWrap = "anywhere";
  }

  for (const [side, property] of borderProperties) {
    const edge = resolveBorderSide(border?.[side], theme);
    if (edge) style[property] = edge;
  }
  return { style, wrapText };
}

function parseMergeRanges(ws: ExcelJS.Worksheet) {
  const masterMap = new Map<string, { rowSpan: number; colSpan: number; r2: number; c2: number }>();
  const hiddenSet = new Set<string>();
  const merges: string[] = (ws.model as { merges?: string[] }).merges ?? [];

  for (const ref of merges) {
    const [startRef, endRef] = ref.split(":");
    if (!startRef || !endRef) continue;
    const { r: startRow, c: startCol } = decodeA1Cell(startRef);
    const { r: endRow, c: endCol } = decodeA1Cell(endRef);
    const [r1, c1] = [startRow + 1, startCol + 1];
    const [r2, c2] = [endRow + 1, endCol + 1];
    masterMap.set(`${r1}:${c1}`, { rowSpan: r2 - r1 + 1, colSpan: c2 - c1 + 1, r2, c2 });
    for (let r = r1; r <= r2; r += 1) {
      for (let c = c1; c <= c2; c += 1) {
        if (r !== r1 || c !== c1) hiddenSet.add(`${r}:${c}`);
      }
    }
  }
  return { masterMap, hiddenSet };
}

async function parseWithExcelJs(bytes: Uint8Array): Promise<StyledSheet[]> {
  const theme = await extractWorkbookTheme(bytes);
  const wb = new ExcelJS.Workbook();
  const buf = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  await wb.xlsx.load(buf);

  return wb.worksheets.map((ws) => {
    const totalRows = ws.rowCount;
    const rowLimit = Math.min(totalRows, MAX_ROWS);
    const colCount = Math.min(Math.max(ws.columnCount, 1), MAX_COLS);
    const defaultColW = ws.properties?.defaultColWidth ?? 8.43;
    const defaultRowH = ws.properties?.defaultRowHeight ?? 15;
    const showGridLines = ws.views?.[0]?.showGridLines !== false;

    const colWidths = Array.from({ length: colCount }, (_, i) => {
      const w = ws.getColumn(i + 1).width ?? defaultColW;
      return Math.max(16, Math.min(720, Math.round(w * 7 + 5)));
    });
    const { masterMap, hiddenSet } = parseMergeRanges(ws);

    const rows: StyledRow[] = [];
    for (let r = 1; r <= rowLimit; r += 1) {
      const row = ws.getRow(r);
      const cells: StyledCell[] = [];
      for (let c = 1; c <= colCount; c += 1) {
        const key = `${r}:${c}`;
        if (hiddenSet.has(key)) {
          cells.push({ text: "", hidden: true, style: {} });
          continue;
        }
        const cell = row.getCell(c);
        const span = masterMap.get(key);
        const { style, wrapText } = extractCellStyle(cell, theme);
        if (span) {
          const bottomEdge = ws.getRow(span.r2).getCell(c).border?.bottom;
          const rightEdge = row.getCell(span.c2).border?.right;
          if (!style.borderBottom && bottomEdge)
            style.borderBottom = resolveBorderSide(bottomEdge, theme);
          if (!style.borderRight && rightEdge)
            style.borderRight = resolveBorderSide(rightEdge, theme);
        }
        cells.push({
          ...formatCellValue(cell),
          rowSpan: span?.rowSpan,
          colSpan: span?.colSpan,
          wrapText,
          style,
        });
      }
      const height = Math.max(6, Math.round((row.height ?? defaultRowH) * 1.33));
      rows.push({ rowNum: r, height, cells });
    }

    return {
      name: ws.name,
      colCount,
      colWidths,
      totalWidth: colWidths.reduce((sum, w) => sum + w, 42),
      showGridLines,
      rows,
      totalRows,
      truncated: totalRows > MAX_ROWS,
    };
  });
}

export async function parseStyledWorkbook(
  bytes: Uint8Array,
  fileName: string,
): Promise<StyledSheet[]> {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext !== "xls" && ext !== "csv" && ext !== "tsv") {
    try {
      const sheets = await parseWithExcelJs(bytes);
      if (sheets.length || ext === "xlsx" || ext === "xlsm") return sheets;
    } catch {
      // Try SheetJS for workbooks ExcelJS cannot read.
    }
  }
  const { parseWithSheetJsFallback } = await import("./excelSheetJsFallback");
  return parseWithSheetJsFallback(bytes);
}
