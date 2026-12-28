import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useKeyBindings } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { CanvasDocument } from "@/types";
import { CanvasEmptyState } from "./CanvasEmptyState";
import { CanvasHeaderBar, type CanvasMode } from "./CanvasHeaderBar";
import { CanvasPreview } from "./CanvasPreview";
import { replaceSavedCanvas, saveLocalCanvases, toggleNthCanvasTask } from "./canvasStore";

const CanvasMarkdownEditor = lazy(() => import("./CanvasMarkdownEditor"));

interface ChannelCanvasTabProps {
  workspaceId: string;
  channelId: string;
  channelLabel: string;
  canvases: CanvasDocument[];
  selectedCanvasId: string | null;
  isLoading: boolean;
  isFetching: boolean;
  onSelectCanvasId: (id: string) => void;
  onRefresh: () => void;
}

/** Real Slack Canvas-style document viewer & @uiw/react-md-editor in the channel sub-tabs. */
export function ChannelCanvasTab({
  workspaceId,
  channelId,
  channelLabel,
  canvases,
  selectedCanvasId,
  isLoading,
  isFetching,
  onSelectCanvasId,
  onRefresh,
}: ChannelCanvasTabProps) {
  const qc = useQueryClient();

  const isCreatingNew = selectedCanvasId === "__new__";
  const doc = isCreatingNew
    ? null
    : (canvases.find((c) => c.id === selectedCanvasId) ?? canvases[0] ?? null);

  const defaultTitle = `${channelLabel} Canvas`;
  const emptyEditor = {
    mode: "view" as CanvasMode,
    title: defaultTitle,
    markdown: "",
    savedBanner: false,
    copied: false,
  };
  const newCanvasEditor = {
    ...emptyEditor,
    mode: "edit" as const,
    markdown: `# ${channelLabel} Notes\n\n- [ ] Add key links & milestones\n`,
  };
  const savedEditor = doc
    ? { ...emptyEditor, title: doc.title, markdown: doc.markdown }
    : emptyEditor;
  const [editor, setEditor] = useState(isCreatingNew ? newCanvasEditor : savedEditor);
  const revision = JSON.stringify([isCreatingNew, doc?.id, doc?.title, doc?.markdown]);
  const editorRevision = useRef(revision);

  useEffect(() => {
    if (editorRevision.current === revision) return;
    editorRevision.current = revision;
    setEditor((previous) =>
      isCreatingNew ? newCanvasEditor : { ...savedEditor, savedBanner: previous.savedBanner },
    );
  }, [revision, isCreatingNew, newCanvasEditor, savedEditor]);

  const saveMutation = useMutation({
    mutationFn: (payload: { canvasId: string | null; title: string; markdown: string }) =>
      tauriApi.saveChannelCanvas({ workspaceId, channelId, ...payload }),
    onSuccess: async (saved, { canvasId }) => {
      const queryKey = queryKeys.channelCanvases(workspaceId, channelId);
      await qc.cancelQueries({ queryKey });
      const nextList = qc.setQueryData<CanvasDocument[]>(queryKey, (latest) =>
        replaceSavedCanvas(latest ?? canvases, canvasId, saved),
      );
      if (nextList) saveLocalCanvases(workspaceId, channelId, nextList);
      onSelectCanvasId(saved.id);
      setEditor((p) => ({ ...p, mode: "view", savedBanner: saved.remoteSynced }));
      window.setTimeout(() => setEditor((p) => ({ ...p, savedBanner: false })), 2000);
    },
  });

  const save = (title: string, markdown: string) =>
    saveMutation.mutate({ canvasId: doc?.id ?? null, title, markdown });

  useKeyBindings([
    {
      key: "s",
      mod: true,
      allowInInput: true,
      enabled: editor.mode !== "view" && !saveMutation.isPending,
      handler: () => save(editor.title, editor.markdown),
    },
    {
      key: KEYS.ESCAPE,
      allowInInput: true,
      enabled: editor.mode !== "view",
      handler: () => setEditor((p) => ({ ...p, mode: "view" })),
    },
  ]);

  if (isLoading && canvases.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-16 text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading canvas…
      </div>
    );
  }

  if (!doc && editor.mode === "view") {
    return (
      <CanvasEmptyState
        channelLabel={channelLabel}
        isFetching={isFetching}
        onRefresh={onRefresh}
        onCreate={() => setEditor(newCanvasEditor)}
      />
    );
  }

  return (
    <div
      data-canvas-view="true"
      className="flex flex-1 flex-col overflow-hidden bg-[var(--sl-canvas-bg)]"
    >
      <CanvasHeaderBar
        doc={doc}
        mode={editor.mode}
        savedBanner={editor.savedBanner}
        copied={editor.copied}
        isFetching={isFetching}
        isSaving={saveMutation.isPending}
        onCopy={() => {
          void navigator.clipboard?.writeText(editor.markdown);
          setEditor((p) => ({ ...p, copied: true }));
          window.setTimeout(() => setEditor((p) => ({ ...p, copied: false })), 1500);
        }}
        onRefresh={onRefresh}
        onChangeMode={(mode) => setEditor((p) => ({ ...p, mode }))}
        onSave={() => save(editor.title, editor.markdown)}
      />

      {doc && !doc.remoteSynced && editor.mode === "view" && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 border-b border-[var(--sl-canvas-border)] px-6 py-2 text-xs text-[var(--sl-text-secondary)]"
        >
          Changes are saved locally and still need to sync with Slack.
          <button
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => save(doc.title, doc.markdown)}
            className="rounded border border-[var(--sl-canvas-border)] px-2 py-1 hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
          >
            Retry Sync
          </button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-8 py-7">
        <div className="mx-auto max-w-3xl">
          {editor.mode === "view" ? (
            <>
              {!editor.markdown
                .trimStart()
                .toLowerCase()
                .startsWith(`# ${editor.title.trim().toLowerCase()}`) && (
                <h1 className="mb-4 text-[26px] font-bold tracking-tight text-[var(--sl-text-primary)]">
                  {editor.title}
                </h1>
              )}
              <CanvasPreview
                markdown={editor.markdown}
                onToggleTask={(taskIndex) => {
                  if (saveMutation.isPending) return;
                  const nextMd = toggleNthCanvasTask(editor.markdown, taskIndex);
                  setEditor((p) => ({ ...p, markdown: nextMd }));
                  save(editor.title, nextMd);
                }}
              />
            </>
          ) : (
            <div className="space-y-3">
              <input
                data-canvas-title-input="true"
                value={editor.title}
                onChange={(e) => setEditor((p) => ({ ...p, title: e.target.value }))}
                placeholder="Untitled canvas"
                className="w-full border-b border-[var(--sl-canvas-border)] bg-transparent pb-2 text-[24px] font-bold tracking-tight text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
              <Suspense fallback={<p role="status">Loading Markdown editor…</p>}>
                <CanvasMarkdownEditor
                  key={`${doc?.id ?? "new"}-${doc?.updatedAt ?? 0}`}
                  value={editor.markdown}
                  onChange={(markdown) => setEditor((p) => ({ ...p, markdown }))}
                />
              </Suspense>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
