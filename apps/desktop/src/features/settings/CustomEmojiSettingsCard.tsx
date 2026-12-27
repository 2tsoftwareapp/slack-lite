import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Link2, Loader2, Search, SmilePlus, Trash2 } from "lucide-react";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { CustomEmojiModal } from "./CustomEmojiModal";
import { filterCustomEmojiEntries, type CustomEmojiFilterTab } from "./customEmojiSchema";

export function CustomEmojiSettingsCard() {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const loadCustomEmojis = useAppStore((s) => s.loadCustomEmojis);
  const qc = useQueryClient();

  const [ui, setUi] = useState<{
    query: string;
    tab: CustomEmojiFilterTab;
    modalMode: "upload" | "alias" | null;
    confirmDelete: string | null;
  }>({ query: "", tab: "all", modalMode: null, confirmDelete: null });

  const emojiQuery = useQuery({
    queryKey: queryKeys.customEmojis(activeWorkspaceId ?? ""),
    queryFn: () => tauriApi.listCustomEmojiEntries(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const syncWorkspaceEmojis = () => {
    if (!activeWorkspaceId) return;
    void qc.invalidateQueries({ queryKey: queryKeys.customEmojis(activeWorkspaceId) });
    void loadCustomEmojis(activeWorkspaceId, true);
  };

  const removeMutation = useMutation({
    mutationFn: (name: string) => tauriApi.removeCustomEmoji(activeWorkspaceId!, name),
    onSuccess: () => {
      setUi((prev) => ({ ...prev, confirmDelete: null }));
      syncWorkspaceEmojis();
    },
  });

  const entries = emojiQuery.data ?? [];
  const filtered = useMemo(
    () => filterCustomEmojiEntries(entries, ui.query, ui.tab),
    [entries, ui.query, ui.tab],
  );

  if (!activeWorkspaceId) return null;

  return (
    <section
      data-custom-emoji-card="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SmilePlus className="h-4 w-4 text-[var(--sl-link)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
              Workspace custom emojis
              <span className="ml-2 rounded-full bg-[var(--sl-badge-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--sl-text-secondary)]">
                {entries.length}
              </span>
            </h2>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Upload new emojis, create aliases, or remove existing workspace emojis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-open-emoji-alias="true"
            onClick={() => setUi((p) => ({ ...p, modalMode: "alias" }))}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <Link2 className="h-3.5 w-3.5" />
            Add alias
          </button>
          <button
            type="button"
            data-open-emoji-upload="true"
            onClick={() => setUi((p) => ({ ...p, modalMode: "upload" }))}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Add emoji
          </button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sl-text-muted)]" />
          <input
            data-custom-emoji-search="true"
            value={ui.query}
            onChange={(e) => setUi((p) => ({ ...p, query: e.target.value }))}
            placeholder="Filter custom emojis..."
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-1.5 pl-8 pr-3 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-[11px]">
          {(["all", "images", "aliases"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              data-custom-emoji-tab={tab}
              onClick={() => setUi((p) => ({ ...p, tab }))}
              className={`rounded px-2.5 py-1 font-medium capitalize transition-colors ${
                ui.tab === tab
                  ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                  : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {removeMutation.error instanceof Error && (
        <p className="mb-2 text-xs text-[var(--sl-danger-text)]">{removeMutation.error.message}</p>
      )}

      {emojiQuery.isLoading ? (
        <div className="flex items-center justify-center gap-2 py-6 text-xs text-[var(--sl-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading custom emojis...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--sl-canvas-border)] py-6 text-center text-xs text-[var(--sl-text-muted)]">
          {entries.length === 0
            ? "No custom emojis in this workspace yet."
            : "No custom emojis match your filter."}
        </div>
      ) : (
        <div className="max-h-64 divide-y divide-[var(--sl-canvas-border)] overflow-y-auto rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)]">
          {filtered.slice(0, 120).map((entry) => (
            <div
              key={entry.name}
              data-custom-emoji-row={entry.name}
              className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-[var(--sl-canvas-hover)]/50"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {entry.url ? (
                  <img
                    src={entry.url}
                    alt={`:${entry.name}:`}
                    loading="lazy"
                    className="h-6 w-6 shrink-0 rounded object-contain"
                  />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--sl-badge-bg)] text-[10px] text-[var(--sl-text-muted)]">
                    :
                  </span>
                )}
                <span className="truncate font-mono font-medium text-[var(--sl-text-primary)]">
                  :{entry.name}:
                </span>
                {entry.aliasFor ? (
                  <span className="rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10px] text-[var(--sl-text-muted)]">
                    alias → :{entry.aliasFor}:
                  </span>
                ) : (
                  <span className="text-[10px] text-[var(--sl-text-muted)]">image</span>
                )}
              </div>

              {ui.confirmDelete === entry.name ? (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    data-custom-emoji-confirm-delete={entry.name}
                    disabled={removeMutation.isPending}
                    onClick={() => removeMutation.mutate(entry.name)}
                    className="rounded bg-[var(--sl-danger-text)] px-2 py-0.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setUi((p) => ({ ...p, confirmDelete: null }))}
                    className="rounded border border-[var(--sl-canvas-border)] px-2 py-0.5 text-[11px] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-custom-emoji-delete={entry.name}
                  title={`Remove :${entry.name}:`}
                  onClick={() => setUi((p) => ({ ...p, confirmDelete: entry.name }))}
                  className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {ui.modalMode && (
        <CustomEmojiModal
          workspaceId={activeWorkspaceId}
          initialMode={ui.modalMode}
          existingEntries={entries}
          onSaved={syncWorkspaceEmojis}
          onClose={() => setUi((p) => ({ ...p, modalMode: null }))}
        />
      )}
    </section>
  );
}
