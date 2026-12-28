import { AlertTriangle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { openExternalUrl } from "@/lib/externalLink";
import { excelColLabel } from "./excelCellAddress";
import { parseStyledWorkbook, type StyledSheet } from "./excelStyleParser";

interface SpreadsheetPreviewProps {
  bytes: Uint8Array;
  fileName: string;
}

export function SpreadsheetPreview({ bytes, fileName }: SpreadsheetPreviewProps) {
  const [sheets, setSheets] = useState<StyledSheet[] | null>(null);
  const [activeSheet, setActiveSheet] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSheets(null);
    setActiveSheet(0);
    setError(null);

    void parseStyledWorkbook(bytes, fileName)
      .then((parsed) => {
        if (!cancelled) setSheets(parsed);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not parse spreadsheet");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bytes, fileName]);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--sl-danger-text)]">
        <AlertTriangle className="h-6 w-6" />
        <p>{error}</p>
      </div>
    );
  }

  if (sheets === null) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--sl-link)]" />
        Loading spreadsheet styles...
      </div>
    );
  }

  const sheet = sheets[Math.min(activeSheet, sheets.length - 1)];
  if (!sheet || sheet.rows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-xs text-[var(--sl-text-muted)]">
        This sheet is empty.
      </div>
    );
  }

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden">
      <div className="min-w-0 flex-1 overflow-x-auto overflow-y-auto bg-[var(--sl-preview-bg)] text-[var(--sl-preview-text)]">
        <table
          className="border-collapse text-xs"
          style={{ tableLayout: "fixed", width: sheet.totalWidth }}
        >
          <colgroup>
            <col style={{ width: 42 }} />
            {sheet.colWidths.map((w, idx) => (
              <col key={idx} style={{ width: w }} />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-10 bg-[var(--sl-preview-header-bg)] text-[var(--sl-preview-muted)]">
            <tr>
              <th className="sticky left-0 z-20 border border-[var(--sl-preview-border)] bg-[var(--sl-preview-header-bg)] px-2 py-1 text-center font-mono text-[10px]">
                #
              </th>
              {sheet.colWidths.map((_, cIdx) => (
                <th
                  key={cIdx}
                  className="border border-[var(--sl-preview-border)] px-2 py-1 text-center font-mono text-[11px] font-semibold"
                >
                  {excelColLabel(cIdx)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row) => (
              <tr key={row.rowNum} style={row.height ? { height: row.height } : undefined}>
                <td className="sticky left-0 z-[1] border border-[var(--sl-preview-border)] bg-[var(--sl-preview-header-bg)] px-1.5 py-1 text-right font-mono text-[10px] text-[var(--sl-preview-muted)]">
                  {row.rowNum}
                </td>
                {row.cells.map((cell, cIdx) => {
                  if (cell.hidden) return null;
                  return (
                    <td
                      key={cIdx}
                      rowSpan={cell.rowSpan}
                      colSpan={cell.colSpan}
                      title={cell.text}
                      style={cell.style}
                      className={`px-1 py-0.5 align-middle leading-snug ${
                        sheet.showGridLines
                          ? "border border-[var(--sl-preview-grid-border)]"
                          : "border border-transparent"
                      } ${
                        cell.wrapText
                          ? "whitespace-pre-wrap break-words"
                          : "overflow-hidden text-ellipsis whitespace-nowrap"
                      }`}
                    >
                      {cell.hyperlink ? (
                        <a
                          href={cell.hyperlink}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => {
                            e.preventDefault();
                            void openExternalUrl(cell.hyperlink!);
                          }}
                          className="text-[var(--sl-preview-link)] underline"
                          style={{ color: cell.style.color }}
                        >
                          {cell.text}
                        </a>
                      ) : (
                        cell.text
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {sheets.map((s, idx) => (
            <button
              key={s.name}
              type="button"
              onClick={() => setActiveSheet(idx)}
              className={`shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                idx === activeSheet
                  ? "bg-[var(--sl-link)]/15 text-[var(--sl-link)]"
                  : "text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
        {sheet.truncated && (
          <span className="shrink-0 text-[11px] text-[var(--sl-text-muted)]">
            Showing first 500 of {sheet.totalRows} rows
          </span>
        )}
      </div>
    </div>
  );
}
