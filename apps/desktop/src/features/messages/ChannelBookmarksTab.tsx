import { useState } from "react";
import { Bookmark, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { openExternalUrl } from "@/lib/externalLink";
import { tauriApi } from "@/services/tauri";
import type { ChannelBookmark } from "@/types";
import { BookmarkEditorForm, type BookmarkFormValues } from "./BookmarkEditorForm";

interface ChannelBookmarksTabProps {
  workspaceId: string;
  channelId: string;
  bookmarks: ChannelBookmark[];
  onBookmarksChange: (next: ChannelBookmark[]) => void;
}

type EditorState =
  | { mode: "closed" }
  | { mode: "add" }
  | { mode: "edit"; bookmark: ChannelBookmark };

interface BookmarksUiState {
  editor: EditorState;
  deletingId: string | null;
  error: string | null;
}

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
  const [ui, setUi] = useState<BookmarksUiState>({
    editor: { mode: "closed" },
    deletingId: null,
    error: null,
  });

  const handleSave = async (values: BookmarkFormValues) => {
    setUi((prev) => ({ ...prev, error: null }));
    try {
      if (ui.editor.mode === "edit") {
        const updated = await tauriApi.editBookmark(
          workspaceId,
          channelId,
          ui.editor.bookmark.id,
          values.title,
          values.link,
          values.emoji,
        );
        onBookmarksChange(bookmarks.map((b) => (b.id === updated.id ? updated : b)));
      } else {
        const created = await tauriApi.addBookmark(
          workspaceId,
          channelId,
          values.title,
          values.link,
          values.emoji || null,
        );
        onBookmarksChange([...bookmarks, created]);
      }
      setUi((prev) => ({ ...prev, editor: { mode: "closed" }, error: null }));
    } catch (err) {
      setUi((prev) => ({ ...prev, error: errorMessage(err, "Could not save bookmark") }));
    }
  };

  const handleRemove = async (bm: ChannelBookmark) => {
    if (ui.deletingId) return;
    setUi((prev) => ({ ...prev, deletingId: bm.id, error: null }));
    try {
      await tauriApi.removeBookmark(workspaceId, channelId, bm.id);
      onBookmarksChange(bookmarks.filter((b) => b.id !== bm.id));
    } catch (err) {
      setUi((prev) => ({ ...prev, error: errorMessage(err, "Could not remove bookmark") }));
    } finally {
      setUi((prev) => ({ ...prev, deletingId: null }));
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[var(--sl-text-muted)]">
            {bookmarks.length} {bookmarks.length === 1 ? "bookmark" : "bookmarks"}
          </p>
          {ui.editor.mode === "closed" && (
            <button
              type="button"
              onClick={() => setUi((prev) => ({ ...prev, editor: { mode: "add" }, error: null }))}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Add bookmark
            </button>
          )}
        </div>

        {ui.editor.mode !== "closed" && (
          <BookmarkEditorForm
            key={ui.editor.mode === "edit" ? ui.editor.bookmark.id : "add"}
            mode={ui.editor.mode}
            initialValues={
              ui.editor.mode === "edit"
                ? {
                    title: ui.editor.bookmark.title,
                    link: ui.editor.bookmark.link,
                    emoji: ui.editor.bookmark.emoji ?? "",
                  }
                : { title: "", link: "", emoji: "" }
            }
            onCancel={() => setUi((prev) => ({ ...prev, editor: { mode: "closed" }, error: null }))}
            onSubmit={handleSave}
          />
        )}

        {ui.error && <p className="text-xs text-[var(--sl-danger-text)]">{ui.error}</p>}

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
                    <p className="truncate text-xs font-semibold text-[var(--sl-text-primary)]">{bm.title}</p>
                    <p className="truncate text-[11px] text-[var(--sl-text-muted)]">{bm.link}</p>
                  </div>
                </a>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="Edit bookmark"
                    onClick={() =>
                      setUi((prev) => ({ ...prev, editor: { mode: "edit", bookmark: bm }, error: null }))
                    }
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-canvas-bg)] hover:text-[var(--sl-text-primary)] group-hover:opacity-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete bookmark"
                    disabled={ui.deletingId !== null}
                    onClick={() => void handleRemove(bm)}
                    className="rounded p-1 text-[var(--sl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--sl-danger-bg)] hover:text-[var(--sl-danger-text)] group-hover:opacity-100 disabled:opacity-50"
                  >
                    {ui.deletingId === bm.id ? (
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
