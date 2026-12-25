import { Cpu } from "lucide-react";
import type { ProcessMetrics } from "@/types";
import { formatRoleLabel } from "./formatMetrics";

interface ProcessTreeTableProps {
  processes: ProcessMetrics[];
  totalRssMb: number;
}

export function ProcessTreeTable({ processes, totalRssMb }: ProcessTreeTableProps) {
  return (
    <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[var(--sl-text-secondary)]" />
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
            Process tree
          </h2>
        </div>
        <span className="text-[11px] text-[var(--sl-text-muted)]">
          {processes.length} active process{processes.length === 1 ? "" : "es"}
        </span>
      </div>

      {processes.length === 0 ? (
        <p className="text-xs text-[var(--sl-text-muted)]">No process telemetry available.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--sl-canvas-border)] text-[11px] text-[var(--sl-text-muted)]">
                <th className="pb-2 pr-3 font-medium">Process</th>
                <th className="pb-2 pr-3 font-medium">Role</th>
                <th className="pb-2 pr-3 text-right font-medium">PID</th>
                <th className="pb-2 pr-3 text-right font-medium">RAM (RSS)</th>
                <th className="pb-2 pr-3 text-right font-medium">Share</th>
                <th className="pb-2 pr-3 text-right font-medium">CPU</th>
                <th className="pb-2 text-right font-medium">Threads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sl-canvas-border)]">
              {processes.map((proc) => {
                const share =
                  totalRssMb > 0 ? Math.min(100, (proc.rssMb / totalRssMb) * 100) : 0;
                return (
                  <tr key={proc.pid} className="text-[var(--sl-text-primary)]">
                    <td className="max-w-[200px] truncate py-2 pr-3 font-medium" title={proc.name}>
                      {proc.name}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className="inline-block rounded px-1.5 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: "var(--sl-canvas-bg)",
                          color:
                            proc.role === "core"
                              ? "var(--sl-presence-online)"
                              : "var(--sl-text-secondary)",
                        }}
                      >
                        {formatRoleLabel(proc.role)}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-[var(--sl-text-muted)]">
                      {proc.pid}
                    </td>
                    <td className="py-2 pr-3 text-right font-medium tabular-nums">
                      {proc.rssMb.toFixed(1)} MB
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-[var(--sl-text-muted)]">
                      {share.toFixed(0)}%
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {proc.cpuPercent.toFixed(1)}%
                    </td>
                    <td className="py-2 text-right tabular-nums text-[var(--sl-text-muted)]">
                      {proc.threadCount ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
