import { useForm } from "@tanstack/react-form";
import { Loader2, X } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import { normalizeCommandError } from "@/services/tauri/invoke";
import { useAppStore } from "@/stores/useAppStore";
import type { AppViewSurface } from "@/types";
import { AppViewBlockList, AppViewInput } from "./AppViewBlockList";
import { serializeAppModalState } from "./appModalPayload";
import { useAppModalStore } from "./appModalStore";

/** Global Slack App Modal dialog host supporting interactive Block Kit forms & submission. */
export function AppModalHost() {
  const workspaceId = useAppModalStore((s) => s.workspaceId);
  const modal = useAppModalStore((s) => s.modal);
  const revision = useAppModalStore((s) => s.revision);

  if (!modal || !workspaceId) return null;
  return (
    <AppModalForm key={revision} workspaceId={workspaceId} modal={modal} revision={revision} />
  );
}

function AppModalForm({
  workspaceId,
  modal,
  revision,
}: {
  workspaceId: string;
  modal: AppViewSurface;
  revision: number;
}) {
  const activeChannelId = useAppStore((s) => s.activeChannelId) ?? "";
  const closeModal = useAppModalStore((s) => s.closeModal);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: closeModal });

  const form = useForm({
    defaultValues: { inputs: modal.blocks.map((block) => block.inputElement?.initialValue ?? "") },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        const payload = serializeAppModalState(modal.blocks, value.inputs);
        const nextView = await tauriApi.submitAppModal(workspaceId, modal.viewId, payload);
        const current = useAppModalStore.getState();
        if (current.revision !== revision) return;
        if (nextView) current.openModal(workspaceId, nextView);
        else current.closeModal();
      } catch (err) {
        if (useAppModalStore.getState().revision === revision) {
          setSubmitError(normalizeCommandError(err).message);
        }
      }
    },
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={modal.title}
      data-app-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <h2 className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
            {modal.title}
          </h2>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="rounded-md p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.state.isSubmitting) void form.handleSubmit();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 overflow-y-auto p-5">
            <AppViewBlockList
              workspaceId={workspaceId}
              channelId={activeChannelId}
              viewId={modal.viewId}
              blocks={modal.blocks}
              renderInput={(block, index) => (
                <form.Field
                  name={`inputs[${index}]`}
                  validators={{
                    onSubmit: block.optional
                      ? undefined
                      : z
                          .string()
                          .trim()
                          .min(1, `${block.label || "This field"} is required.`),
                  }}
                >
                  {(field) => (
                    <AppViewInput
                      block={block}
                      value={field.state.value}
                      error={field.state.meta.errors[0]?.message}
                      onChange={field.handleChange}
                    />
                  )}
                </form.Field>
              )}
            />
            {submitError && (
              <p className="mt-3 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-xs text-[var(--sl-danger-text)]">
                {submitError}
              </p>
            )}
          </div>

          <footer className="flex items-center justify-end gap-2 border-t border-[var(--sl-canvas-border)] px-5 py-3">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              {modal.closeLabel || "Cancel"}
            </button>
            {modal.submitLabel && (
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting) => (
                  <button
                    type="submit"
                    data-app-modal-submit="true"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {modal.submitLabel}
                  </button>
                )}
              </form.Subscribe>
            )}
          </footer>
        </form>
      </div>
    </div>
  );
}
