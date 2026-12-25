import { useState } from "react";
import type { MetricsSample } from "@/types";

interface ResourceTimelineChartProps {
  history: MetricsSample[];
  targetMb: number;
}

type ChartMode = "ram" | "cpu";

const WIDTH = 640;
const HEIGHT = 148;
const PAD_X = 36;
const PAD_Y = 14;

export function ResourceTimelineChart({ history, targetMb }: ResourceTimelineChartProps) {
  const [mode, setMode] = useState<ChartMode>("ram");

  const innerW = WIDTH - PAD_X * 2;
  const innerH = HEIGHT - PAD_Y * 2;
  const count = history.length;

  const maxY =
    mode === "ram"
      ? Math.max(targetMb, ...history.map((h) => h.totalRssMb), 50) * 1.1
      : Math.max(10, ...history.map((h) => h.cpuPercent)) * 1.25;

  const xFor = (idx: number) =>
    count <= 1 ? PAD_X + innerW : PAD_X + (idx / (count - 1)) * innerW;
  const yFor = (val: number) => PAD_Y + innerH - (Math.min(val, maxY) / maxY) * innerH;

  const primaryPoints = history
    .map((s, idx) => `${xFor(idx).toFixed(1)},${yFor(mode === "ram" ? s.totalRssMb : s.cpuPercent).toFixed(1)}`)
    .join(" ");

  const corePoints =
    mode === "ram"
      ? history
          .map((s, idx) => `${xFor(idx).toFixed(1)},${yFor(s.coreRssMb).toFixed(1)}`)
          .join(" ")
      : "";

  const budgetY = mode === "ram" ? yFor(targetMb) : null;
  const latest = history[count - 1];

  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
            Live timeline
          </h2>
          <span className="text-[11px] text-[var(--sl-text-muted)]">
            {count} sample{count === 1 ? "" : "s"} (rolling 60-sample window)
          </span>
        </div>

        <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("ram")}
            className={`rounded px-2.5 py-0.5 font-medium transition-colors ${
              mode === "ram"
                ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            }`}
          >
            RAM (MB)
          </button>
          <button
            type="button"
            onClick={() => setMode("cpu")}
            className={`rounded px-2.5 py-0.5 font-medium transition-colors ${
              mode === "cpu"
                ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
            }`}
          >
            CPU (%)
          </button>
        </div>
      </div>

      {count < 2 ? (
        <div className="flex h-[148px] items-center justify-center rounded border border-dashed border-[var(--sl-canvas-border)] text-xs text-[var(--sl-text-muted)]">
          Collecting live samples...
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-[148px] w-full overflow-visible"
          role="img"
          aria-label={mode === "ram" ? "RAM usage over time" : "CPU usage over time"}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = PAD_Y + innerH * (1 - ratio);
            const labelVal = maxY * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={PAD_X}
                  x2={WIDTH - PAD_X}
                  y1={y}
                  y2={y}
                  stroke="var(--sl-canvas-border)"
                  strokeWidth="1"
                />
                <text
                  x={PAD_X - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="var(--sl-text-muted)"
                >
                  {mode === "ram" ? `${Math.round(labelVal)}` : `${labelVal.toFixed(0)}%`}
                </text>
              </g>
            );
          })}

          {budgetY !== null && (
            <g>
              <line
                x1={PAD_X}
                x2={WIDTH - PAD_X}
                y1={budgetY}
                y2={budgetY}
                stroke="var(--sl-presence-warn)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={WIDTH - PAD_X}
                y={budgetY - 4}
                textAnchor="end"
                fontSize="9"
                fill="var(--sl-presence-warn)"
              >
                Budget {targetMb} MB
              </text>
            </g>
          )}

          {mode === "ram" && corePoints && (
            <polyline
              fill="none"
              stroke="var(--sl-text-muted)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              points={corePoints}
            />
          )}

          <polyline
            fill="none"
            stroke="var(--sl-presence-online)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={primaryPoints}
          />
        </svg>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--sl-text-muted)]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--sl-presence-online)" }}
            />
            {mode === "ram" ? "Total app RAM (Rust + WebView)" : "Total app CPU %"}
          </span>
          {mode === "ram" && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-3 border-t border-dashed"
                style={{ borderColor: "var(--sl-text-muted)" }}
              />
              Rust core only
            </span>
          )}
        </div>
        {latest && (
          <span>
            Latest:{" "}
            <strong className="text-[var(--sl-text-primary)]">
              {mode === "ram"
                ? `${latest.totalRssMb.toFixed(1)} MB (Rust ${latest.coreRssMb.toFixed(1)} MB)`
                : `${latest.cpuPercent.toFixed(1)}%`}
            </strong>
          </span>
        )}
      </div>
    </section>
  );
}
