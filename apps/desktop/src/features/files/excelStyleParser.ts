import ExcelJS from "exceljs";
import type { CSSProperties } from "react";
import * as XLSX from "xlsx";
import {
  extractWorkbookTheme,
  type RawExcelColor,
  resolveBorderSide,
  resolveColor,
} from "./excelColorPalette";
import { excelColLabel, parseWithSheetJsFallback } from "./excelSheetJsFallback";

export { excelColLabel };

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
  const val = cell.value;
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
  if (typeof val === "number" && cell.numFmt?.includes("%")) {
    return { text: `${(val * 100).toFixed(cell.numFmt.includes(".") ? 1 : 0)}%` };
  }
  return { text: cell.text || String(val) };
}

function extractCellStyle(
  cell: ExcelJS.Cell,
  theme: string[],
): { style: CSSProperties; wrapText: boolean } {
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

  if (fill) {
    if (fill.type === "pattern" && fill.pattern && fill.pattern !== "none") {
      const bg =
        resolveColor(fill.fgColor as RawExcelColor, theme) ??
        resolveColor(fill.bgColor as RawExcelColor, theme);
      if (bg) style.backgroundColor = bg;
    } else if (fill.type === "gradient" && fill.stops?.length) {
      const bg = resolveColor(fill.stops[0].color as RawExcelColor, theme);
      if (bg) style.backgroundColor = bg;
    }
  }

  let wrapText = false;
  if (alignment) {
    if (
      alignment.horizontal === "center" ||
      alignment.horizontal === "right" ||
      alignment.horizontal === "left" ||
      alignment.horizontal === "justify"
    ) {
      style.textAlign = alignment.horizontal;
    }
    if (
      alignment.vertical === "top" ||
      alignment.vertical === "middle" ||
      alignment.vertical === "bottom"
    ) {
      style.verticalAlign = alignment.vertical;
    }
    if (alignment.indent && alignment.indent > 0) {
      style.paddingLeft = `${4 + alignment.indent * 10}px`;
    }
    if (alignment.wrapText) {
      wrapText = true;
      style.whiteSpace = "pre-wrap";
      style.overflowWrap = "anywhere";
    }
  }

  if (border) {
    const bt = resolveBorderSide(border.top, theme);
    const br = resolveBorderSide(border.right, theme);
    const bb = resolveBorderSide(border.bottom, theme);
    const bl = resolveBorderSide(border.left, theme);
    if (bt) style.borderTop = bt;
    if (br) style.borderRight = br;
    if (bb) style.borderBottom = bb;
    if (bl) style.borderLeft = bl;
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
    const s = XLSX.utils.decode_cell(startRef);
    const e = XLSX.utils.decode_cell(endRef);
    const r1 = s.r + 1;
    const c1 = s.c + 1;
    const r2 = e.r + 1;
    const c2 = e.c + 1;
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
    const totalWidth = 42 + colWidths.reduce((sum, w) => sum + w, 0);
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
        const formatted = formatCellValue(cell);
        cells.push({
          text: formatted.text,
          hyperlink: formatted.hyperlink,
          rowSpan: span?.rowSpan,
          colSpan: span?.colSpan,
          wrapText,
          style,
        });
      }
      const h = row.height ?? defaultRowH;
      rows.push({
        rowNum: r,
        height: Math.max(6, Math.round(h * 1.33)),
        cells,
      });
    }

    return {
      name: ws.name,
      colCount,
      colWidths,
      totalWidth,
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
  if (ext === "xlsx" || ext === "xlsm") {
    try {
      return await parseWithExcelJs(bytes);
    } catch {
      return parseWithSheetJsFallback(bytes);
    }
  }
  return parseWithSheetJsFallback(bytes);
}
