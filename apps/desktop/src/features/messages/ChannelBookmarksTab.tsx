import { useMutation } from "@tanstack/react-query";
import { Bookmark, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { openExternalUrl } from "@/lib/externalLink";
import { tauriApi } from "@/services/tauri";
import type { ChannelBookmark } from "@/types";
import { BookmarkEditorForm, type BookmarkFormValues } from "./BookmarkEditorForm";

interface ChannelBookmarksTabProps {
  workspaceId: string;
  channelId: string;
  bookmarks: ChannelBookmark[];
  onBookmarksChange: (update: (current?: ChannelBookmark[]) => ChannelBookmark[]) => void;
}

type EditorState =
  { mode: "closed" } | { mode: "add" } | { mode: "edit"; bookmark: ChannelBookmark };

function errorMessage(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

/** Displays channel bookmarks with inline Add, Edit, and Delete synced to Slack. */
export function ChannelBookmarksTab({
  workspaceId,
  channelId,
  bookmarks,
  onBookmarksChange,
}: ChannelBookmarksTabProps) {
  const [editor, setEditor] = useState<EditorState>({ mode: "closed" });
  const [error, setError] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (values: BookmarkFormValues) => {
      if (editor.mode === "edit") {
        const updated = await tauriApi.editBookmark(
          workspaceId,
          channelId,
          editor.bookmark.id,
          values.title,
          values.link,
          values.emoji,
        );
        return { mode: "edit" as const, item: updated };
      }
      const created = await tauriApi.addBookmark(
        workspaceId,
        channelId,
        values.title,
        values.link,
        values.emoji || null,
      );
      return { mode: "add" as const, item: created };
    },
    onSuccess: ({ mode, item }) => {
      onBookmarksChange((current = []) =>
        mode === "edit" ? current.map((b) => (b.id === item.id ? item : b)) : [...current, item],
      );
      setEditor({ mode: "closed" });
      setError(null);
    },
    onError: (err) => setError(errorMessage(err, "Could not save bookmark")),
  });

  const removeMutation = useMutation({
    mutationFn: async (bm: ChannelBookmark) => {
      await tauriApi.removeBookmark(workspaceId, channelId, bm.id);
      return bm.id;
    },
    onSuccess: (removedId) => {
      setError(null);
      onBookmarksChange((current = []) => current.filter((b) => b.id !== removedId));
    },
    onError: (err) => setError(errorMessage(err, "Could not remove bookmark")),
  });

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[var(--sl-text-muted)]">
            {bookmarks.length} {bookmarks.length === 1 ? "bookmark" : "bookmarks"}
          </p>
          {editor.mode === "closed" && (
            <button
              type="button"
              onClick={() => {
                setEditor({ mode: "add" });
                setError(null);
              }}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Add bookmark
            </button>
          )}
        </div>

        {editor.mode !== "closed" && (
          <BookmarkEditorForm
            key={editor.mode === "edit" ? editor.bookmark.id : "add"}
            mode={editor.mode}
            initialValues={
              editor.mode === "edit"
                ? {
                    title: editor.bookmark.title,
                    link: editor.bookmark.link,
                    emoji: editor.bookmark.emoji ?? "",
                  }
                : { title: "", link: "", emoji: "" }
            }
            onCancel={() => {
              setEditor({ mode: "closed" });
              setError(null);
            }}
            onSubmit={async (values) => {
              await saveMutation.mutateAsync(values);
            }}
          />
        )}

        {error && <p className="text-xs text-[var(--sl-danger-text)]">{error}</p>}

        {bookmarks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center text-xs text-[var(--sl-text-muted)]">
            <Bookmark className="mb-2 h-6 w-6 opacity-60" />
            <p>No bookmarks in this channel yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="group flex items-center justify-between gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3.5 py-2.5 hover:bg-[var(--sl-canvas-hover)]"
              >
                <a
                  href={bm.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    void openExternalUrl(bm.link);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5"
                >
                  {bm.iconUrl ? (
                    <img src={bm.iconUrl} alt="" className="h-4 w-4 shrink-0 rounded" />
                  ) : (
                    <Bookmark className="h-4 w-4 shrink-0 text-[var(--sl-link)]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">
                      {bm.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--sl-text-muted)]">{bm.link}</p>
                  </div>
                </a>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="Edit bookmark"
                    onClick={() => {
                      setEditor({ mode: "edit", bookmark: bm });
                      setError(null);
                    }}
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-canvas-bg)] hover:text-[var(--sl-text-primary)] group-hover:opacity-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete bookmark"
                    disabled={removeMutation.isPending}
                    onClick={() => removeMutation.mutate(bm)}
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)] group-hover:opacity-100 disabled:opacity-50"
                  >
                    {removeMutation.isPending && removeMutation.variables?.id === bm.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
