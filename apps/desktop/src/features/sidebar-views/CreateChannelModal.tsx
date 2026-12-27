import { useForm } from "@tanstack/react-form";
import { Hash, Loader2, Lock, X } from "lucide-react";
import { useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { createChannelSchema, normalizeChannelSlug } from "@/lib/formSchemas";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";

interface CreateChannelModalProps {
  workspaceId: string;
  onClose: () => void;
}

/** Modal dialog to create a new public or private Slack channel using TanStack Form + Zod. */
export function CreateChannelModal({ workspaceId, onClose }: CreateChannelModalProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const form = useForm({
    defaultValues: { name: "", description: "", isPrivate: false },
    validators: { onSubmit: createChannelSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        const created = await tauriApi.createChannel(
          workspaceId,
          normalizeChannelSlug(value.name),
          value.isPrivate,
          value.description.trim() || undefined,
        );
        useAppStore.setState((state) => ({
          conversations: [created, ...state.conversations.filter((c) => c.id !== created.id)],
        }));
        onClose();
        void useAppStore.getState().selectChannel(created.id, true);
      } catch (err) {
        setSubmitError(
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Could not create channel",
        );
      }
    },
  });

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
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
          <form.Field name="name">
            {(field) => {
              const slug = normalizeChannelSlug(field.state.value);
              const err = field.state.meta.errors[0];
              return (
                <div>
                  <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
                    Name
                  </label>
                  <form.Subscribe selector={(s) => s.values.isPrivate}>
                    {(isPrivate) => (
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
                          value={field.state.value}
                          onChange={(e) => field.handleChange(e.target.value)}
                          onBlur={field.handleBlur}
                          placeholder="e.g. plan-budget"
                          className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] py-2 pr-3 pl-8 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                        />
                      </div>
                    )}
                  </form.Subscribe>
                  {slug && (
                    <form.Subscribe selector={(s) => s.values.isPrivate}>
                      {(isPrivate) => (
                        <p className="mt-1 font-mono text-[11px] text-[var(--sl-text-muted)]">
                          Will be created as {isPrivate ? "🔒" : "#"} {slug}
                        </p>
                      )}
                    </form.Subscribe>
                  )}
                  {err && (
                    <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">{err.message}</p>
                  )}
                </div>
              );
            }}
          </form.Field>

          <form.Field name="isPrivate">
            {(field) => (
              <div>
                <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
                  Visibility
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: false, icon: Hash, title: "Public", desc: "Anyone can join" },
                    { value: true, icon: Lock, title: "Private", desc: "Invite-only" },
                  ].map(({ value, icon: Icon, title, desc }) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => field.handleChange(value)}
                      className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                        field.state.value === value
                          ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10 text-[var(--sl-text-primary)]"
                          : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <div>
                        <p className="font-semibold">{title}</p>
                        <p className="text-[10px] text-[var(--sl-text-muted)]">{desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form.Field>

          <form.Field name="description">
            {(field) => (
              <div>
                <label className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
                  Description{" "}
                  <span className="font-normal text-[var(--sl-text-muted)]">(optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="What's this channel about?"
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                />
              </div>
            )}
          </form.Field>

          {submitError && <p className="text-[11px] text-[var(--sl-danger-text)]">{submitError}</p>}
        </div>

        <form.Subscribe
          selector={(s) => [s.isSubmitting, normalizeChannelSlug(s.values.name)] as const}
        >
          {([isSubmitting, slug]) => (
            <div className="flex justify-end gap-2 border-t border-[var(--sl-canvas-border)] px-4 py-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-md px-3 py-1.5 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!slug || isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-45"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create
              </button>
            </div>
          )}
        </form.Subscribe>
      </form>
    </div>
  );
}
