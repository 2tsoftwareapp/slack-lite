import { Fragment, type ReactNode } from "react";
import { BlockActionsBar } from "@/features/messages/BlockActionsBar";
import { BlockSelectMenu } from "@/features/messages/BlockSelectMenu";
import { SlackMessageText } from "@/features/messages/SlackMessageText";
import type { AppViewBlock, BlockActionElement } from "@/types";

interface AppViewBlockListProps {
  workspaceId: string;
  channelId: string;
  viewId: string;
  blocks: AppViewBlock[];
  renderInput?: (block: InputBlock, index: number) => ReactNode;
}

/** Shared Block Kit surface renderer for App Home tabs and App Modals. */
export function AppViewBlockList({
  workspaceId,
  channelId,
  viewId,
  blocks,
  renderInput = (block) => <AppViewInput block={block} />,
}: AppViewBlockListProps) {
  return (
    <div className="space-y-3.5">
      {blocks.map((block, index) => {
        if (block.blockType === "divider") {
          return <hr key={block.blockId} className="border-[var(--sl-canvas-border)]" />;
        }

        if (block.blockType === "header") {
          return (
            <h3 key={block.blockId} className="text-base font-bold text-[var(--sl-text-primary)]">
              {block.text}
            </h3>
          );
        }

        if (block.blockType === "context") {
          return (
            <p key={block.blockId} className="text-xs text-[var(--sl-text-muted)]">
              {block.text}
            </p>
          );
        }

        if (block.blockType === "section") {
          return (
            <div key={block.blockId} className="flex items-start justify-between gap-3">
              {block.text && (
                <div className="min-w-0 flex-1 text-sm text-[var(--sl-text-primary)]">
                  <SlackMessageText text={block.text} />
                </div>
              )}
              {block.actions.length > 0 && (
                <BlockActionsBar
                  workspaceId={workspaceId}
                  channelId={channelId}
                  messageTs={viewId}
                  actions={block.actions}
                />
              )}
            </div>
          );
        }

        if (block.blockType === "actions") {
          return (
            <BlockActionsBar
              key={block.blockId}
              workspaceId={workspaceId}
              channelId={channelId}
              messageTs={viewId}
              actions={block.actions}
            />
          );
        }

        if (block.blockType === "input" && block.inputElement) {
          return (
            <Fragment key={block.blockId}>
              {renderInput({ ...block, inputElement: block.inputElement }, index)}
            </Fragment>
          );
        }

        return null;
      })}
    </div>
  );
}

type InputBlock = AppViewBlock & { inputElement: BlockActionElement };

interface AppViewInputProps {
  block: InputBlock;
  value?: string;
  error?: string;
  onChange?: (value: string) => void;
}

export function AppViewInput({ block, value, error: err, onChange }: AppViewInputProps) {
  const el = block.inputElement;
  const val = value ?? el.initialValue ?? "";
  const inputCls =
    "w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none";

  return (
    <div className="space-y-1">
      {block.label && (
        <label className="block text-xs font-semibold text-[var(--sl-text-primary)]">
          {block.label}
          {!block.optional && <span className="ml-0.5 text-[var(--sl-danger-text)]">*</span>}
        </label>
      )}
      {el.elementType === "static_select" ? (
        <BlockSelectMenu
          actionId={el.actionId}
          kind="static_select"
          placeholder={block.placeholder || "Select an option"}
          options={el.options}
          selectedValue={val || null}
          onSelect={(next) => onChange?.(next)}
        />
      ) : el.elementType === "datepicker" || el.elementType === "timepicker" ? (
        <input
          type={el.elementType === "datepicker" ? "date" : "time"}
          data-app-modal-input={block.blockId}
          value={val}
          onChange={(e) => onChange?.(e.target.value)}
          className={inputCls}
        />
      ) : block.multiline ? (
        <textarea
          rows={3}
          data-app-modal-input={block.blockId}
          value={val}
          placeholder={block.placeholder ?? undefined}
          onChange={(e) => onChange?.(e.target.value)}
          className={inputCls}
        />
      ) : (
        <input
          type="text"
          data-app-modal-input={block.blockId}
          value={val}
          placeholder={block.placeholder ?? undefined}
          onChange={(e) => onChange?.(e.target.value)}
          className={inputCls}
        />
      )}
      {block.hint && <p className="text-[11px] text-[var(--sl-text-muted)]">{block.hint}</p>}
      {err && <p className="text-[11px] text-[var(--sl-danger-text)]">{err}</p>}
    </div>
  );
}
