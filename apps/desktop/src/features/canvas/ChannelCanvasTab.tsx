import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Cloud, Edit3, Eye, FileEdit, HardDrive, Loader2, Plus, Save } from "lucide-react";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { CanvasDocument } from "@/types";
import {
  loadLocalCanvas,
  saveLocalCanvas,
  toggleCanvasTaskLine,
} from "./canvasStore";
import { CanvasPreview } from "./CanvasPreview";

interface ChannelCanvasTabProps {
  workspaceId: string;
  channelId: string;
  channelLabel: string;
}

const SNIPPETS = [
  { label: "H1", insert: "\n# Heading\n" },
  { label: "H2", insert: "\n## Section\n" },
  { label: "Checklist", insert: "\n- [ ] Action item\n" },
  { label: "Bullet", insert: "\n- Bullet point\n" },
] as const;

/** Slack Canvas viewer & Markdown editor mounted in the channel sub-tabs. */
export function ChannelCanvasTab({
  workspaceId,
  channelId,
  channelLabel,
}: ChannelCanvasTabProps) {
  const qc = useQueryClient();
  const canvasQuery = useQuery({
    queryKey: queryKeys.channelCanvas(workspaceId, channelId),
    queryFn: async () => {
      const local = loadLocalCanvas(workspaceId, channelId);
      try {
        const remote = await tauriApi.getChannelCanvas(workspaceId, channelId);
        if (remote) {
          saveLocalCanvas(workspaceId, channelId, remote);
          return remote;
        }
      } catch {
        // Fall back to local canvas cache.
      }
      return local;
    },
    staleTime: 60_000,
    retry: false,
  });

  const [editor, setEditor] = useState<{
    mode: "view" | "edit";
    title: string;
    markdown: string;
    savedBanner: boolean;
  }>({ mode: "view", title: `${channelLabel} Canvas`, markdown: "", savedBanner: false });

  const doc = canvasQuery.data ?? null;

  useEffect(() => {
    if (doc) {
      setEditor((p) => ({
        ...p,
        title: doc.title,
        markdown: doc.markdown,
      }));
    } else {
      setEditor({
        mode: "view",
        title: `${channelLabel} Canvas`,
        markdown: "",
        savedBanner: false,
      });
    }
  }, [doc, channelLabel]);

  const saveMutation = useMutation({
    mutationFn: async (payload: { title: string; markdown: string }) => {
      const saved = await tauriApi.saveChannelCanvas({
        workspaceId,
        channelId,
        canvasId: doc?.id ?? null,
        title: payload.title,
        markdown: payload.markdown,
      });
      saveLocalCanvas(workspaceId, channelId, saved);
      return saved;
    },
    onSuccess: (saved: CanvasDocument) => {
      qc.setQueryData(queryKeys.channelCanvas(workspaceId, channelId), saved);
      setEditor((p) => ({ ...p, mode: "view", savedBanner: true }));
      window.setTimeout(() => setEditor((p) => ({ ...p, savedBanner: false })), 2000);
    },
  });

  if (canvasQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading canvas…
      </div>
    );
  }

  if (!doc && editor.mode === "view") {
    return (
      <div
        data-canvas-empty="true"
        className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center"
      >
        <FileEdit className="h-8 w-8 text-[var(--sl-text-muted)]" />
        <div>
          <p className="text-sm font-semibold text-[var(--sl-text-primary)]">
            No canvas in {channelLabel} yet
          </p>
          <p className="mt-1 max-w-sm text-xs text-[var(--sl-text-muted)]">
            Create a shared Markdown canvas for runbooks, meeting notes, and interactive checklists.
          </p>
        </div>
        <button
          type="button"
          data-canvas-create-btn="true"
          onClick={() =>
            setEditor({
              mode: "edit",
              title: `${channelLabel} Canvas`,
              markdown: `# ${channelLabel} Notes\n\n- [ ] Add key links & milestones\n`,
              savedBanner: false,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Create canvas
        </button>
      </div>
    );
  }

  return (
    <div data-canvas-view="true" className="flex flex-1 flex-col overflow-hidden bg-[var(--sl-canvas-bg)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--sl-canvas-border)] px-6 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-sm font-bold text-[var(--sl-text-primary)]">{editor.title}</h2>
          {doc && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10px] text-[var(--sl-text-muted)]">
              {doc.remoteSynced ? <Cloud className="h-3 w-3 text-[var(--sl-presence-online)]" /> : <HardDrive className="h-3 w-3" />}
              {doc.remoteSynced ? "Synced with Slack" : "Saved locally"}
            </span>
          )}
          {editor.savedBanner && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--sl-presence-online)]">
              <Check className="h-3 w-3" />
              Saved
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {editor.mode === "edit" ? (
            <>
              <button
                type="button"
                onClick={() => setEditor((p) => ({ ...p, mode: "view" }))}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] px-2.5 py-1 text-xs text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview
              </button>
              <button
                type="button"
                data-canvas-save-btn="true"
                disabled={saveMutation.isPending}
                onClick={() =>
                  saveMutation.mutate({ title: editor.title, markdown: editor.markdown })
                }
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
              >
                {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save canvas
              </button>
            </>
          ) : (
            <button
              type="button"
              data-canvas-edit-btn="true"
              onClick={() => setEditor((p) => ({ ...p, mode: "edit" }))}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit canvas
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto max-w-3xl">
          {editor.mode === "edit" ? (
            <div className="space-y-3">
              <input
                data-canvas-title-input="true"
                value={editor.title}
                onChange={(e) => setEditor((p) => ({ ...p, title: e.target.value }))}
                placeholder="Canvas title"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-2 text-base font-bold text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-1">
                {SNIPPETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() =>
                      setEditor((p) => ({ ...p, markdown: `${p.markdown}${s.insert}` }))
                    }
                    className="rounded border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
                  >
                    + {s.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={14}
                data-canvas-markdown-input="true"
                value={editor.markdown}
                onChange={(e) => setEditor((p) => ({ ...p, markdown: e.target.value }))}
                placeholder="Write Markdown notes, headings, and - [ ] checklists…"
                className="w-full rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-3.5 font-mono text-xs leading-relaxed text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
            </div>
          ) : (
            <CanvasPreview
              markdown={editor.markdown}
              onToggleTask={(lineIndex) => {
                const nextMd = toggleCanvasTaskLine(editor.markdown, lineIndex);
                setEditor((p) => ({ ...p, markdown: nextMd }));
                saveMutation.mutate({ title: editor.title, markdown: nextMd });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
