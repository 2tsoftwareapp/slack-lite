import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { AppViewBlockList } from "./AppViewBlockList";
import { useAppModalStore } from "./appModalStore";

/** Global Slack App Modal dialog host supporting interactive Block Kit forms & submission. */
export function AppModalHost() {
  const workspaceId = useAppModalStore((s) => s.workspaceId);
  const modal = useAppModalStore((s) => s.modal);
  const openModal = useAppModalStore((s) => s.openModal);
  const closeModal = useAppModalStore((s) => s.closeModal);
  const activeChannelId = useAppStore((s) => s.activeChannelId) ?? "";

  const [formState, setFormState] = useState<{
    values: Record<string, string>;
    errors: Record<string, string>;
    submitting: boolean;
    submitError: string | null;
  }>({ values: {}, errors: {}, submitting: false, submitError: null });

  useEffect(() => {
    if (!modal) return;
    const initial: Record<string, string> = {};
    for (const b of modal.blocks) {
      if (b.blockType === "input" && b.inputElement?.initialValue) {
        initial[b.blockId] = b.inputElement.initialValue;
      }
    }
    setFormState({ values: initial, errors: {}, submitting: false, submitError: null });
  }, [modal]);

  useKeyListener(
    { key: KEYS.ESCAPE, allowInInput: true, handler: closeModal },
    { enabled: Boolean(modal) },
  );

  if (!modal || !workspaceId) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const payload: Record<string, Record<string, unknown>> = {};

    for (const b of modal.blocks) {
      if (b.blockType !== "input" || !b.inputElement) continue;
      const el = b.inputElement;
      const raw = (formState.values[b.blockId] ?? "").trim();
      if (!b.optional && !raw) {
        errors[b.blockId] = `${b.label || "This field"} is required.`;
        continue;
      }
      if (el.elementType === "static_select") {
        payload[b.blockId] = {
          [el.actionId]: { type: "static_select", selected_option: raw ? { value: raw } : null },
        };
      } else if (el.elementType === "datepicker") {
        payload[b.blockId] = { [el.actionId]: { type: "datepicker", selected_date: raw || null } };
      } else if (el.elementType === "timepicker") {
        payload[b.blockId] = { [el.actionId]: { type: "timepicker", selected_time: raw || null } };
      } else {
        payload[b.blockId] = { [el.actionId]: { type: "plain_text_input", value: raw } };
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormState((p) => ({ ...p, errors }));
      return;
    }

    setFormState((p) => ({ ...p, errors: {}, submitting: true, submitError: null }));
    try {
      const nextView = await tauriApi.submitAppModal(workspaceId, modal.viewId, payload);
      if (nextView) openModal(workspaceId, nextView);
      else closeModal();
    } catch (err) {
      setFormState((p) => ({
        ...p,
        submitting: false,
        submitError: err instanceof Error ? err.message : "Failed to submit modal.",
      }));
    }
  };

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

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-5">
            <AppViewBlockList
              workspaceId={workspaceId}
              channelId={activeChannelId}
              viewId={modal.viewId}
              blocks={modal.blocks}
              inputValues={formState.values}
              inputErrors={formState.errors}
              onInputChange={(blockId, value) =>
                setFormState((p) => ({
                  ...p,
                  values: { ...p.values, [blockId]: value },
                  errors: { ...p.errors, [blockId]: "" },
                }))
              }
            />
            {formState.submitError && (
              <p className="mt-3 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] px-3 py-2 text-xs text-[var(--sl-danger-text)]">
                {formState.submitError}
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
              <button
                type="submit"
                data-app-modal-submit="true"
                disabled={formState.submitting}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
              >
                {formState.submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {modal.submitLabel}
              </button>
            )}
          </footer>
        </form>
      </div>
    </div>
  );
}
