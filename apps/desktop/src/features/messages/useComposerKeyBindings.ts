import type { RefObject } from "react";
import { useKeyBindings, useKeyListener } from "@/hooks/useKeyListener";
import { KEYS, type KeyBinding } from "@/lib/keyboard";
import type { ComposerEnterBehavior } from "@/stores/slices/types";
import type { FormatAction } from "./ComposerToolbar";

interface UseComposerKeyBindingsOptions {
  editorRef: RefObject<HTMLDivElement | null>;
  workspaceId: string | null;
  threadTs?: string;
  enterBehavior: ComposerEnterBehavior;
  hasAttachments: boolean;
  hasModalOpen: boolean;
  hasSuggest: boolean;
  onMoveSuggestUp: () => void;
  onMoveSuggestDown: () => void;
  onSelectSuggest: () => void;
  onDismissSuggest: () => void;
  onEditLastMessage?: () => void;
  onOpenSnippet: () => void;
  onFormat: (action: FormatAction) => void;
  onSubmit: () => void;
}

/** Attaches all composer keyboard shortcuts via the shared `useKeyListener` layer. */
export function useComposerKeyBindings({
  editorRef,
  workspaceId,
  threadTs,
  enterBehavior,
  hasAttachments,
  hasModalOpen,
  hasSuggest,
  onMoveSuggestUp,
  onMoveSuggestDown,
  onSelectSuggest,
  onDismissSuggest,
  onEditLastMessage,
  onOpenSnippet,
  onFormat,
  onSubmit,
}: UseComposerKeyBindingsOptions): void {
  // Allow pressing Enter immediately after dropping files even if focus is outside the editor.
  useKeyListener(
    { key: KEYS.ENTER, handler: onSubmit },
    { enabled: !threadTs && hasAttachments && !hasModalOpen },
  );

  const editorBindings: KeyBinding[] = [
    { key: KEYS.ARROW_UP, allowInInput: true, enabled: hasSuggest, handler: onMoveSuggestUp },
    {
      key: KEYS.ARROW_UP,
      allowInInput: true,
      enabled: !hasSuggest && Boolean(onEditLastMessage),
      handler: () => onEditLastMessage?.(),
    },
    { key: KEYS.ARROW_DOWN, allowInInput: true, enabled: hasSuggest, handler: onMoveSuggestDown },
    { key: KEYS.TAB, allowInInput: true, enabled: hasSuggest, handler: onSelectSuggest },
    { key: KEYS.ENTER, allowInInput: true, enabled: hasSuggest, handler: onSelectSuggest },
    { key: KEYS.ESCAPE, allowInInput: true, enabled: hasSuggest, handler: onDismissSuggest },
    {
      key: KEYS.ENTER,
      mod: true,
      shift: true,
      allowInInput: true,
      enabled: Boolean(workspaceId),
      handler: onOpenSnippet,
    },
    { key: "b", mod: true, allowInInput: true, handler: () => onFormat("bold") },
    { key: "i", mod: true, allowInInput: true, handler: () => onFormat("italic") },
    { key: "x", mod: true, shift: true, allowInInput: true, handler: () => onFormat("strike") },
    { key: "c", mod: true, shift: true, allowInInput: true, handler: () => onFormat("code") },
    { key: "u", mod: true, shift: true, allowInInput: true, handler: () => onFormat("link") },
    { key: "7", mod: true, shift: true, allowInInput: true, handler: () => onFormat("ordered") },
    { key: "8", mod: true, shift: true, allowInInput: true, handler: () => onFormat("bullet") },
    { key: "9", mod: true, shift: true, allowInInput: true, handler: () => onFormat("quote") },
    // Support both Cmd+Enter (macOS) and Ctrl+Enter (Windows/Linux/cross-platform) in all modes.
    {
      key: KEYS.ENTER,
      meta: true,
      allowInInput: true,
      stopPropagation: true,
      handler: onSubmit,
    },
    {
      key: KEYS.ENTER,
      ctrl: true,
      allowInInput: true,
      stopPropagation: true,
      handler: onSubmit,
    },
    {
      key: KEYS.ENTER,
      allowInInput: true,
      enabled: enterBehavior === "send",
      stopPropagation: true,
      handler: onSubmit,
    },
  ];
  useKeyBindings(editorBindings, { targetRef: editorRef });
}
