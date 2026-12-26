import type { CSSProperties } from "react";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import * as XLSX from "xlsx";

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

// Fallback Office theme colors (lt1, dk1, lt2, dk2, accent1..accent6)
const DEFAULT_THEME_PALETTE = [
  "#FFFFFF", "#000000", "#E7E6E6", "#44546A",
  "#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47",
];

// Standard OOXML indexed color table (0..63), plus 64=system fg, 65=system bg
const INDEXED_PALETTE: ReadonlyArray<string> = [
  "#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF", "#00FFFF",
  "#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF", "#00FFFF",
  "#800000", "#008000", "#000080", "#808000", "#800080", "#008080", "#C0C0C0", "#808080",
  "#9999FF", "#993366", "#FFFFCC", "#CCFFFF", "#660066", "#FF8080", "#0066CC", "#CCCCFF",
  "#000080", "#FF00FF", "#FFFF00", "#00FFFF", "#800080", "#800000", "#008080", "#0000FF",
  "#00CCFF", "#CCFFFF", "#CCFFCC", "#FFFF99", "#99CCFF", "#FF99CC", "#CC99FF", "#FFCC99",
  "#3366FF", "#33CCCC", "#99CC00", "#FFCC00", "#FF9900", "#FF6600", "#666699", "#969696",
  "#003366", "#339966", "#003300", "#333300", "#993300", "#993366", "#333399", "#333333",
];

type RawExcelColor = Partial<ExcelJS.Color> & {
  theme?: number;
  tint?: number;
  indexed?: number;
};

async function extractWorkbookTheme(bytes: Uint8Array): Promise<string[]> {
  try {
    const zip = await JSZip.loadAsync(bytes);
    const themeFile = zip.file("xl/theme/theme1.xml");
    if (!themeFile) return DEFAULT_THEME_PALETTE;
    const xml = await themeFile.async("string");
    const tagOrder = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6"];
    return tagOrder.map((tag, idx) => {
      const m = xml.match(new RegExp(`<a:${tag}>([\\s\\S]*?)</a:${tag}>`));
      if (!m) return DEFAULT_THEME_PALETTE[idx];
      const hex = m[1].match(/(?:val|lastClr)="([0-9A-Fa-f]{6})"/)?.[1];
      return hex ? `#${hex}` : DEFAULT_THEME_PALETTE[idx];
    });
  } catch {
    return DEFAULT_THEME_PALETTE;
  }
}

function applyTint(hex: string, tint: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const adj = (c: number) =>
    tint < 0 ? Math.round(c * (1 + tint)) : Math.round(c + (255 - c) * tint);
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
  return `#${toHex(adj(r))}${toHex(adj(g))}${toHex(adj(b))}`;
}

function resolveColor(color: RawExcelColor | undefined, theme: string[]): string | undefined {
  if (!color) return undefined;
  if (color.argb && color.argb.length >= 6) {
    if (color.argb.toUpperCase() === "00000000") return undefined;
    const hex = color.argb.length === 8 ? color.argb.slice(2) : color.argb;
    return `#${hex}`;
  }
  if (typeof color.theme === "number" && theme[color.theme]) {
    const base = theme[color.theme];
    return typeof color.tint === "number" && color.tint !== 0 ? applyTint(base, color.tint) : base;
  }
  if (typeof color.indexed === "number") {
    if (color.indexed === 64) return "#000000";
    if (color.indexed === 65) return "#FFFFFF";
    if (INDEXED_PALETTE[color.indexed]) return INDEXED_PALETTE[color.indexed];
  }
  return undefined;
}

function resolveBorderSide(side: Partial<ExcelJS.Border> | undefined, theme: string[]): string | undefined {
  if (!side?.style) return undefined;
  const color = resolveColor(side.color as RawExcelColor, theme) ?? "#000000";
  if (side.style === "thick") return `2px solid ${color}`;
  if (side.style === "medium" || side.style === "mediumDashed") return `1.5px solid ${color}`;
  if (side.style === "dashed" || side.style === "dashDot") return `1px dashed ${color}`;
  if (side.style === "dotted" || side.style === "hair") return `1px dotted ${color}`;
  if (side.style === "double") return `3px double ${color}`;
  return `1px solid ${color}`;
}

function formatCellValue(cell: ExcelJS.Cell): { text: string; hyperlink?: string } {
  const val = cell.value;
  if (val == null) return { text: "" };
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return { text: val.richText.map((r) => r.text).join("") };
    }
    if ("hyperlink" in val && typeof val.hyperlink === "string") {
      return {
        text: ("text" in val && typeof val.text === "string" ? val.text : val.hyperlink),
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
    if (alignment.vertical === "top" || alignment.vertical === "middle" || alignment.vertical === "bottom") {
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
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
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
          if (!style.borderBottom && bottomEdge) style.borderBottom = resolveBorderSide(bottomEdge, theme);
          if (!style.borderRight && rightEdge) style.borderRight = resolveBorderSide(rightEdge, theme);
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

function parseWithSheetJsFallback(bytes: Uint8Array): StyledSheet[] {
  const wb = XLSX.read(bytes, { type: "array" });
  return wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    const slice = rawRows.slice(0, MAX_ROWS);
    const colCount = Math.min(
      Math.max(slice.reduce((m, r) => Math.max(m, r.length), 1), 1),
      MAX_COLS,
    );
    const colWidths = Array.from({ length: colCount }, () => 130);
    const rows: StyledRow[] = slice.map((r, idx) => ({
      rowNum: idx + 1,
      cells: Array.from({ length: colCount }, (_, c) => ({
        text: r[c] == null ? "" : String(r[c]),
        style: idx === 0 ? { fontWeight: 600, backgroundColor: "#f8fafc" } : {},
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

export async function parseStyledWorkbook(bytes: Uint8Array, fileName: string): Promise<StyledSheet[]> {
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
