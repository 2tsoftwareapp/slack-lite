import type ExcelJS from "exceljs";
import JSZip from "jszip";

// Fallback Office theme colors (lt1, dk1, lt2, dk2, accent1..accent6)
const DEFAULT_THEME_PALETTE = [
  "#FFFFFF",
  "#000000",
  "#E7E6E6",
  "#44546A",
  "#4472C4",
  "#ED7D31",
  "#A5A5A5",
  "#FFC000",
  "#5B9BD5",
  "#70AD47",
];

// Standard OOXML indexed color table (0..63), plus 64=system fg, 65=system bg
const INDEXED_PALETTE: ReadonlyArray<string> = [
  "#000000",
  "#FFFFFF",
  "#FF0000",
  "#00FF00",
  "#0000FF",
  "#FFFF00",
  "#FF00FF",
  "#00FFFF",
  "#000000",
  "#FFFFFF",
  "#FF0000",
  "#00FF00",
  "#0000FF",
  "#FFFF00",
  "#FF00FF",
  "#00FFFF",
  "#800000",
  "#008000",
  "#000080",
  "#808000",
  "#800080",
  "#008080",
  "#C0C0C0",
  "#808080",
  "#9999FF",
  "#993366",
  "#FFFFCC",
  "#CCFFFF",
  "#660066",
  "#FF8080",
  "#0066CC",
  "#CCCCFF",
  "#000080",
  "#FF00FF",
  "#FFFF00",
  "#00FFFF",
  "#800080",
  "#800000",
  "#008080",
  "#0000FF",
  "#00CCFF",
  "#CCFFFF",
  "#CCFFCC",
  "#FFFF99",
  "#99CCFF",
  "#FF99CC",
  "#CC99FF",
  "#FFCC99",
  "#3366FF",
  "#33CCCC",
  "#99CC00",
  "#FFCC00",
  "#FF9900",
  "#FF6600",
  "#666699",
  "#969696",
  "#003366",
  "#339966",
  "#003300",
  "#333300",
  "#993300",
  "#993366",
  "#333399",
  "#333333",
];

export type RawExcelColor = Partial<ExcelJS.Color> & {
  theme?: number;
  tint?: number;
  indexed?: number;
};

/** Parses `xl/theme/theme1.xml` inside an `.xlsx` archive to recover workbook theme colors. */
export async function extractWorkbookTheme(bytes: Uint8Array): Promise<string[]> {
  try {
    const zip = await JSZip.loadAsync(bytes);
    const themeFile = zip.file("xl/theme/theme1.xml");
    if (!themeFile) return DEFAULT_THEME_PALETTE;
    const xml = await themeFile.async("string");
    const tagOrder = [
      "lt1",
      "dk1",
      "lt2",
      "dk2",
      "accent1",
      "accent2",
      "accent3",
      "accent4",
      "accent5",
      "accent6",
    ];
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

export function resolveColor(
  color: RawExcelColor | undefined,
  theme: string[],
): string | undefined {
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

export function resolveBorderSide(
  side: Partial<ExcelJS.Border> | undefined,
  theme: string[],
): string | undefined {
  if (!side?.style) return undefined;
  const color = resolveColor(side.color as RawExcelColor, theme) ?? "#000000";
  if (side.style === "thick") return `2px solid ${color}`;
  if (side.style === "medium" || side.style === "mediumDashed") return `1.5px solid ${color}`;
  if (side.style === "dashed" || side.style === "dashDot") return `1px dashed ${color}`;
  if (side.style === "dotted" || side.style === "hair") return `1px dotted ${color}`;
  if (side.style === "double") return `3px double ${color}`;
  return `1px solid ${color}`;
}
