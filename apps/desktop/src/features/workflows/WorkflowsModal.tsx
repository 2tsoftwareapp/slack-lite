import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, Loader2, Play, Plus, Search, X, Zap } from "lucide-react";
import { useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { openExternalUrl } from "@/lib/externalLink";
import { KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { WorkflowShortcut } from "@/types";
import { WorkflowAddForm } from "./WorkflowAddForm";
import { loadLocalWorkflows, saveLocalWorkflows } from "./workflowsStore";

interface WorkflowsModalProps {
  workspaceId: string;
  channelId: string;
  channelLabel: string;
  onClose: () => void;
}

/** Discovers and triggers channel/global Slack Workflow Builder shortcuts. */
export function WorkflowsModal({
  workspaceId,
  channelId,
  channelLabel,
  onClose,
}: WorkflowsModalProps) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const workflowsQuery = useQuery<WorkflowShortcut[]>({
    queryKey: queryKeys.channelWorkflows(workspaceId, channelId),
    queryFn: async () => {
      const local = loadLocalWorkflows(workspaceId, channelId);
      try {
        const remote = await tauriApi.listChannelWorkflows(workspaceId, channelId);
        const byId = new Map<string, WorkflowShortcut>();
        for (const w of remote) byId.set(w.id, w);
        for (const w of local) if (!byId.has(w.id)) byId.set(w.id, w);
        return Array.from(byId.values());
      } catch {
        return local;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const triggerMutation = useMutation({
    mutationFn: (wf: WorkflowShortcut) =>
      tauriApi.triggerWorkflowShortcut(workspaceId, channelId, wf.id, wf.triggerUrl),
    onSuccess: (res) => {
      if (res.openedUrl) void openExternalUrl(res.openedUrl);
    },
  });

  const handleAddWorkflow = (created: WorkflowShortcut) => {
    const nextLocal = [...loadLocalWorkflows(workspaceId, channelId), created];
    saveLocalWorkflows(workspaceId, channelId, nextLocal);
    qc.setQueryData(queryKeys.channelWorkflows(workspaceId, channelId), [
      ...(workflowsQuery.data ?? []),
      created,
    ]);
    setAdding(false);
  };

  const q = search.trim().toLowerCase();
  const visible = (workflowsQuery.data ?? []).filter(
    (w) =>
      !q || w.title.toLowerCase().includes(q) || (w.description ?? "").toLowerCase().includes(q),
  );

  return (
    <div
      data-workflows-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[var(--sl-presence-warn)]" />
            <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">
              Workflows in {channelLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sl-text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workflows…"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              data-workflow-add-toggle="true"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add link
            </button>
          </div>

          {adding && (
            <WorkflowAddForm
              channelId={channelId}
              onAdd={handleAddWorkflow}
              onCancel={() => setAdding(false)}
            />
          )}

          {triggerMutation.isError && (
            <p
              role="alert"
              className="rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-xs text-[var(--sl-danger-text)]"
            >
              Could not run the workflow. {triggerMutation.error.message}
            </p>
          )}

          {triggerMutation.data && (
            <div
              data-workflow-status="true"
              className="flex items-center gap-2 rounded-md border border-[var(--sl-presence-online)]/40 bg-[var(--sl-canvas-surface)] px-3 py-2 text-xs text-[var(--sl-presence-online)]"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>{triggerMutation.data.message}</span>
            </div>
          )}

          {workflowsQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--sl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading workflows…
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--sl-canvas-border)] py-8 text-center text-xs text-[var(--sl-text-muted)]">
              No featured workflows found in {channelLabel}. Pin a Slack Workflow URL with{" "}
              <span className="font-semibold">Add link</span>.
            </div>
          ) : (
            <div className="space-y-2">
              {visible.map((wf) => (
                <div
                  key={wf.id}
                  data-workflow-item-id={wf.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">
                      {wf.title}
                    </p>
                    {wf.description && (
                      <p className="mt-0.5 truncate text-[11px] text-[var(--sl-text-muted)]">
                        {wf.description}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {wf.triggerUrl && (
                      <button
                        type="button"
                        title="Open in Slack"
                        onClick={() => void openExternalUrl(wf.triggerUrl!)}
                        className="rounded border border-[var(--sl-canvas-border)] p-1.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      data-workflow-run-btn={wf.id}
                      disabled={triggerMutation.isPending}
                      onClick={() => triggerMutation.mutate(wf)}
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
                    >
                      <Play className="h-3 w-3" />
                      Run
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
