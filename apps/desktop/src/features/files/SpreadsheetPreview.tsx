import { useMemo, useState } from "react";
import * as XLSX from "xlsx";

interface SpreadsheetPreviewProps {
  bytes: Uint8Array;
}

const MAX_PREVIEW_ROWS = 500;
const MAX_PREVIEW_COLS = 50;

export function SpreadsheetPreview({ bytes }: SpreadsheetPreviewProps) {
  const parsed = useMemo(() => {
    try {
      const wb = XLSX.read(bytes, { type: "array" });
      return { wb, error: null as string | null };
    } catch (err) {
      return {
        wb: null,
        error: err instanceof Error ? err.message : "Could not parse spreadsheet",
      };
    }
  }, [bytes]);

  const sheetNames = parsed.wb?.SheetNames ?? [];
  const [activeSheet, setActiveSheet] = useState(0);

  const table = useMemo(() => {
    if (!parsed.wb || sheetNames.length === 0) return null;
    const name = sheetNames[Math.min(activeSheet, sheetNames.length - 1)];
    const ws = parsed.wb.Sheets[name];
    if (!ws) return null;
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    const truncatedRows = rawRows.length > MAX_PREVIEW_ROWS;
    const rows = rawRows.slice(0, MAX_PREVIEW_ROWS).map((row) =>
      row.slice(0, MAX_PREVIEW_COLS).map((cell) => (cell == null ? "" : String(cell))),
    );
    const colCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
    return { rows, colCount, totalRows: rawRows.length, truncatedRows };
  }, [activeSheet, parsed.wb, sheetNames]);

  if (parsed.error) {
    return (
      <div className="p-6 text-center text-xs text-[var(--sl-danger-text)]">{parsed.error}</div>
    );
  }

  if (!table || table.rows.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-[var(--sl-text-muted)]">
        This sheet is empty.
      </div>
    );
  }

  const [headerRow, ...bodyRows] = table.rows;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {sheetNames.length > 1 && (
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5">
          {sheetNames.map((name, idx) => (
            <button
              key={name}
              type="button"
              onClick={() => setActiveSheet(idx)}
              className={`shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                idx === activeSheet
                  ? "bg-[var(--sl-link)]/15 text-[var(--sl-link)]"
                  : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--sl-canvas-surface)]">
            <tr>
              <th className="w-10 border border-[var(--sl-canvas-border)] px-2 py-1.5 text-right font-mono text-[10px] text-[var(--sl-text-muted)]">
                #
              </th>
              {Array.from({ length: table.colCount }, (_, cIdx) => (
                <th
                  key={cIdx}
                  className="max-w-xs truncate border border-[var(--sl-canvas-border)] px-2.5 py-1.5 font-semibold text-[var(--sl-text-primary)]"
                >
                  {headerRow[cIdx] || `Col ${cIdx + 1}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bodyRows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-[var(--sl-canvas-hover)]/60">
                <td className="border border-[var(--sl-canvas-border)] px-2 py-1 text-right font-mono text-[10px] text-[var(--sl-text-muted)]">
                  {rIdx + 2}
                </td>
                {Array.from({ length: table.colCount }, (_, cIdx) => (
                  <td
                    key={cIdx}
                    className="max-w-xs truncate border border-[var(--sl-canvas-border)] px-2.5 py-1 text-[var(--sl-text-secondary)]"
                    title={row[cIdx] ?? ""}
                  >
                    {row[cIdx] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {table.truncatedRows && (
        <div className="border-t border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-[11px] text-[var(--sl-text-muted)]">
          Showing first {MAX_PREVIEW_ROWS} of {table.totalRows} rows. Download the file to view all.
        </div>
      )}
    </div>
  );
}
