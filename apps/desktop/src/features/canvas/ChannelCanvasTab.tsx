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
import { saveLocalCanvases, toggleNthCanvasTask } from "./canvasStore";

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
  const revision = JSON.stringify([isCreatingNew ? "__new__" : doc?.id, doc?.updatedAt]);
  const editorRevision = useRef(revision);

  useEffect(() => {
    if (editorRevision.current === revision) return;
    editorRevision.current = revision;
    setEditor((previous) =>
      isCreatingNew ? newCanvasEditor : { ...savedEditor, savedBanner: previous.savedBanner },
    );
  }, [revision, isCreatingNew, newCanvasEditor, savedEditor]);

  const saveMutation = useMutation({
    mutationFn: async (payload: { title: string; markdown: string }) => {
      const saved = await tauriApi.saveChannelCanvas({
        workspaceId,
        channelId,
        canvasId: doc?.id ?? null,
        title: payload.title,
        markdown: payload.markdown,
      });
      const nextList = canvases.some((c) => c.id === saved.id)
        ? canvases.map((c) => (c.id === saved.id ? saved : c))
        : [...canvases, saved];
      saveLocalCanvases(workspaceId, channelId, nextList);
      return { saved, nextList };
    },
    onSuccess: ({ saved, nextList }) => {
      qc.setQueryData(queryKeys.channelCanvases(workspaceId, channelId), nextList);
      onSelectCanvasId(saved.id);
      setEditor((p) => ({ ...p, mode: "view", savedBanner: true }));
      window.setTimeout(() => setEditor((p) => ({ ...p, savedBanner: false })), 2000);
    },
  });

  useKeyBindings([
    {
      key: "s",
      mod: true,
      allowInInput: true,
      enabled: editor.mode !== "view" && !saveMutation.isPending,
      handler: () => saveMutation.mutate({ title: editor.title, markdown: editor.markdown }),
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
        onSave={() => saveMutation.mutate({ title: editor.title, markdown: editor.markdown })}
      />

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
                  const nextMd = toggleNthCanvasTask(editor.markdown, taskIndex);
                  setEditor((p) => ({ ...p, markdown: nextMd }));
                  saveMutation.mutate({ title: editor.title, markdown: nextMd });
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
