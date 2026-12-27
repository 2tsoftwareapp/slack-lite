import { ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/components/ui";
import { useAppModalStore } from "@/features/apps/appModalStore";
import { openExternalUrl } from "@/lib/externalLink";
import { tauriApi } from "@/services/tauri";
import type { BlockActionElement } from "@/types";
import { BlockSelectMenu } from "./BlockSelectMenu";

interface BlockActionsBarProps {
  workspaceId: string;
  channelId: string;
  messageTs: string;
  actions: BlockActionElement[];
}

/** Renders interactive Slack Block Kit actions (buttons, selects, date/time pickers, checkboxes, overflow). */
export function BlockActionsBar({
  workspaceId,
  channelId,
  messageTs,
  actions,
}: BlockActionsBarProps) {
  const [state, setState] = useState<{
    pendingId: string | null;
    values: Record<string, string>;
    multiValues: Record<string, string[]>;
    error: string | null;
  }>(() => {
    const values: Record<string, string> = {};
    const multiValues: Record<string, string[]> = {};
    for (const el of actions) {
      if (el.initialValue) values[el.actionId] = el.initialValue;
      if (el.initialValues.length > 0) multiValues[el.actionId] = el.initialValues;
    }
    return { pendingId: null, values, multiValues, error: null };
  });

  if (actions.length === 0) return null;

  const dispatch = async (
    el: BlockActionElement,
    payload: { value?: string | null; values?: string[] | null },
  ) => {
    setState((p) => ({ ...p, pendingId: el.actionId, error: null }));
    try {
      const openedModal = await tauriApi.invokeBlockAction({
        workspaceId,
        channelId,
        messageTs,
        blockId: el.blockId,
        actionId: el.actionId,
        elementType: el.elementType,
        value: payload.value ?? null,
        values: payload.values ?? null,
      });
      if (openedModal) {
        useAppModalStore.getState().openModal(workspaceId, openedModal);
      }
      setState((p) => ({ ...p, pendingId: null }));
    } catch (err) {
      setState((p) => ({
        ...p,
        pendingId: null,
        error: err instanceof Error ? err.message : "Action failed.",
      }));
    }
  };

  return (
    <div data-block-actions-bar="true" className="mt-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((el) => {
          const busy = state.pendingId === el.actionId;

          if (el.elementType === "button") {
            const btnStyle =
              el.style === "primary"
                ? "border-transparent bg-[var(--sl-accent)] text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
                : el.style === "danger"
                  ? "border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] text-[var(--sl-danger-text)] hover:opacity-90"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]";
            return (
              <button
                key={`${el.blockId}:${el.actionId}`}
                type="button"
                data-block-button={el.actionId}
                disabled={busy}
                onClick={() => {
                  if (el.url) void openExternalUrl(el.url);
                  else void dispatch(el, { value: el.value ?? el.actionId });
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50",
                  btnStyle,
                )}
              >
                {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>{el.text || "Action"}</span>
                {el.url && <ExternalLink className="h-3 w-3 opacity-80" />}
              </button>
            );
          }

          if (el.elementType === "static_select" || el.elementType === "overflow") {
            return (
              <BlockSelectMenu
                key={`${el.blockId}:${el.actionId}`}
                actionId={el.actionId}
                kind={el.elementType}
                placeholder={el.text || "Select an option"}
                options={el.options}
                selectedValue={state.values[el.actionId] ?? null}
                disabled={busy}
                onSelect={(val) => {
                  setState((p) => ({ ...p, values: { ...p.values, [el.actionId]: val } }));
                  void dispatch(el, { value: val });
                }}
              />
            );
          }

          if (el.elementType === "datepicker" || el.elementType === "timepicker") {
            const inputType = el.elementType === "datepicker" ? "date" : "time";
            return (
              <input
                key={`${el.blockId}:${el.actionId}`}
                type={inputType}
                data-block-picker={el.actionId}
                disabled={busy}
                value={state.values[el.actionId] ?? ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setState((p) => ({ ...p, values: { ...p.values, [el.actionId]: val } }));
                  if (val) void dispatch(el, { value: val });
                }}
                className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none disabled:opacity-50"
              />
            );
          }

          if (el.elementType === "checkboxes") {
            const checked = new Set(state.multiValues[el.actionId] ?? []);
            return (
              <div
                key={`${el.blockId}:${el.actionId}`}
                data-block-checkboxes={el.actionId}
                className="flex flex-wrap items-center gap-3 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5"
              >
                {el.options.map((opt) => {
                  const isChecked = checked.has(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--sl-text-primary)]"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={busy}
                        onChange={() => {
                          const next = new Set(checked);
                          if (isChecked) next.delete(opt.value);
                          else next.add(opt.value);
                          const arr = Array.from(next);
                          setState((p) => ({
                            ...p,
                            multiValues: { ...p.multiValues, [el.actionId]: arr },
                          }));
                          void dispatch(el, { values: arr });
                        }}
                        className="h-3.5 w-3.5 rounded accent-[var(--sl-accent)]"
                      />
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            );
          }

          return null;
        })}
      </div>

      {state.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{state.error}</p>}
    </div>
  );
}
