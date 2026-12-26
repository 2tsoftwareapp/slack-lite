import { useState, type FormEvent } from "react";
import { Hash, Loader2, Lock, X } from "lucide-react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

interface CreateChannelModalProps {
  workspaceId: string;
  onClose: () => void;
}

function previewSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

/** Modal dialog to create a new public or private Slack channel. */
export function CreateChannelModal({ workspaceId, onClose }: CreateChannelModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const slug = previewSlug(name);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!slug || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await tauriApi.createChannel(
        workspaceId,
        slug,
        isPrivate,
        description.trim() || undefined,
      );
      useAppStore.setState((state) => ({
        conversations: [created, ...state.conversations.filter((c) => c.id !== created.id)],
      }));
      onClose();
      void useAppStore.getState().selectChannel(created.id, true);
    } catch (err) {
      setError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not create channel",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-4 py-3">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Create a channel</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-xs">
          <div>
            <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
              Name
            </label>
            <div className="relative">
              {isPrivate ? (
                <Lock className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sl-text-muted)]" />
              ) : (
                <Hash className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sl-text-muted)]" />
              )}
              <input
                autoFocus
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. plan-budget"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-2 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
              />
            </div>
            {slug && (
              <p className="mt-1 font-mono text-[11px] text-[var(--sl-text-muted)]">
                Will be created as {isPrivate ? "🔒" : "#"} {slug}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
              Visibility
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                  !isPrivate
                    ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10 text-[var(--sl-text-primary)]"
                    : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)]"
                }`}
              >
                <Hash className="h-3.5 w-3.5 shrink-0" />
                <div>
                  <p className="font-semibold">Public</p>
                  <p className="text-[10px] text-[var(--sl-text-muted)]">Anyone can join</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                  isPrivate
                    ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10 text-[var(--sl-text-primary)]"
                    : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)]"
                }`}
              >
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <div>
                  <p className="font-semibold">Private</p>
                  <p className="text-[10px] text-[var(--sl-text-muted)]">Invite-only</p>
                </div>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
              Description <span className="font-normal text-[var(--sl-text-muted)]">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's this channel about?"
              className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          </div>

          {error && <p className="text-[11px] text-[var(--sl-danger-text)]">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--sl-canvas-border)] px-4 py-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!slug || submitting}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-45"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create
          </button>
        </div>
      </form>
    </div>
  );
}
