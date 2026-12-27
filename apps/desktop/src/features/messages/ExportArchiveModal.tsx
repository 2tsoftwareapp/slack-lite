import { useForm } from "@tanstack/react-form";
import { CheckCircle2, Download, FolderOpen, Loader2, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/components/ui";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import type { ExportArchiveFormat, ExportArchiveResult } from "@/types";
import {
  dateInputToEpochSec,
  EXPORT_FORMAT_OPTIONS,
  exportArchiveSchema,
  formatExportBytes,
} from "./exportArchiveSchema";

interface ExportArchiveModalProps {
  workspaceId: string;
  channelId: string;
  channelLabel: string;
  onClose: () => void;
}

const fieldErr = (err: unknown): string =>
  typeof err === "string" ? err : ((err as { message?: string } | null)?.message ?? "");

/** Modal to export the local SQLite archive for a channel/DM to Markdown, JSON, or CSV. */
export function ExportArchiveModal({
  workspaceId,
  channelId,
  channelLabel,
  onClose,
}: ExportArchiveModalProps) {
  const [outcome, setOutcome] = useState<{
    result: ExportArchiveResult | null;
    error: string | null;
  }>({
    result: null,
    error: null,
  });

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose }, { enabled: true });

  const form = useForm({
    defaultValues: {
      format: "markdown" as ExportArchiveFormat,
      includeThreads: true,
      afterDate: "",
      beforeDate: "",
    },
    validators: { onSubmit: exportArchiveSchema },
    onSubmit: async ({ value }) => {
      setOutcome({ result: null, error: null });
      try {
        const result = await tauriApi.exportChannelArchive({
          workspaceId,
          channelId,
          channelName: channelLabel,
          format: value.format,
          includeThreads: value.includeThreads,
          afterSec: dateInputToEpochSec(value.afterDate, "start"),
          beforeSec: dateInputToEpochSec(value.beforeDate, "end"),
        });
        setOutcome({ result, error: null });
      } catch (err) {
        setOutcome({ result: null, error: err instanceof Error ? err.message : "Export failed." });
      }
    },
  });

  const inputCls =
    "w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Export local archive for ${channelLabel}`}
      data-export-archive-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
              Export local archive
            </h2>
            <p className="truncate text-xs text-[var(--sl-text-muted)]">
              {channelLabel} · ~/Downloads/SlackLite/exports
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void form.handleSubmit();
          }}
          className="space-y-4 p-5"
        >
          <form.Field name="format">
            {(field) => (
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--sl-text-secondary)]">
                  Format
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {EXPORT_FORMAT_OPTIONS.map((opt) => {
                    const selected = field.state.value === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-export-format={opt.id}
                        aria-pressed={selected}
                        onClick={() => field.handleChange(opt.id)}
                        className={cn(
                          "rounded-lg border p-2.5 text-left transition-colors",
                          selected
                            ? "border-[var(--sl-link)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)]"
                            : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]/50 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{opt.label}</span>
                          <span className="font-mono text-[10px] text-[var(--sl-text-muted)]">
                            {opt.ext}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--sl-text-muted)]">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </form.Field>

          <form.Field name="includeThreads">
            {(field) => (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--sl-text-secondary)]">
                <input
                  type="checkbox"
                  checked={field.state.value}
                  onChange={(e) => field.handleChange(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[var(--sl-accent)]"
                />
                <span>Include cached thread replies</span>
              </label>
            )}
          </form.Field>

          <div className="grid grid-cols-2 gap-3">
            <form.Field name="afterDate">
              {(field) => (
                <label className="space-y-1 text-xs">
                  <span className="block font-medium text-[var(--sl-text-secondary)]">
                    From date
                  </span>
                  <input
                    type="date"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className={inputCls}
                  />
                </label>
              )}
            </form.Field>
            <form.Field name="beforeDate">
              {(field) => (
                <label className="space-y-1 text-xs">
                  <span className="block font-medium text-[var(--sl-text-secondary)]">To date</span>
                  <input
                    type="date"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className={inputCls}
                  />
                  {field.state.meta.errors[0] && (
                    <span className="block text-[11px] text-[var(--sl-danger-text)]">
                      {fieldErr(field.state.meta.errors[0])}
                    </span>
                  )}
                </label>
              )}
            </form.Field>
          </div>

          {outcome.error && (
            <p className="rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-xs text-[var(--sl-danger-text)]">
              {outcome.error}
            </p>
          )}

          {outcome.result && (
            <div
              data-export-archive-result="true"
              className="space-y-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3 text-xs"
            >
              <div className="flex items-center gap-2 font-semibold text-[var(--sl-presence-online)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Exported {outcome.result.messageCount}{" "}
                  {outcome.result.messageCount === 1 ? "message" : "messages"} (
                  {formatExportBytes(outcome.result.bytes)})
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-[var(--sl-text-muted)]">
                {outcome.result.path}
              </p>
              <button
                type="button"
                data-export-reveal-btn="true"
                onClick={() => void tauriApi.revealInFileManager(outcome.result!.path)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Reveal in file manager
              </button>
            </div>
          )}

          <footer className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Close
            </button>
            <form.Subscribe selector={(s) => s.isSubmitting}>
              {(submitting) => (
                <button
                  type="submit"
                  data-export-submit-btn="true"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Export archive
                </button>
              )}
            </form.Subscribe>
          </footer>
        </form>
      </div>
    </div>
  );
}
