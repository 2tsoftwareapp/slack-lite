import { useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { ComposerSuggestPopover } from "./ComposerSuggestPopover";
import { SlackMessageEditor } from "./SlackMessageEditor";
import { useComposerKeyBindings } from "./useComposerKeyBindings";
import { useComposerSuggestions } from "./useComposerSuggestions";
import { useSlackMessageEditor } from "./useSlackMessageEditor";

interface MessageEditBoxProps {
  workspaceId: string;
  initialText: string;
  onSave: (text: string) => Promise<boolean>;
  onCancel: () => void;
}

export function MessageEditBox({
  workspaceId,
  initialText,
  onSave,
  onCancel,
}: MessageEditBoxProps) {
  const [draft, setDraft] = useState(initialText);
  const [saving, setSaving] = useState(false);
  const enterBehavior = useAppStore((s) => s.composerEnterBehavior);
  const customEmojis = useAppStore((s) => s.customEmojisByWorkspace[workspaceId] ?? null);
  const editor = useSlackMessageEditor({
    initialDraft: initialText,
    placeholder: "Edit message",
    customEmojis,
    onChange: setDraft,
    autofocus: true,
  });
  const suggest = useComposerSuggestions(
    workspaceId,
    editor.caretMatch?.kind === "slash" ? null : editor.caretMatch,
  );

  const commit = async () => {
    if (!draft.trim() || saving) return;
    setSaving(true);
    try {
      if (await onSave(draft)) onCancel();
    } finally {
      setSaving(false);
    }
  };

  useComposerKeyBindings({
    editor,
    enterBehavior,
    onCancel,
    onFormat: editor.handleFormat,
    onSubmit: () => void commit(),
    hasSuggest: Boolean(suggest.trigger && suggest.items.length),
    onMoveSuggestUp: suggest.moveUp,
    onMoveSuggestDown: suggest.moveDown,
    onSelectSuggest: () => editor.handleSelectSuggestion(suggest.items[suggest.activeIndex]),
    onDismissSuggest: suggest.dismiss,
  });

  return (
    <div className="relative mt-1 rounded-lg border border-[var(--sl-composer-focus-border)] bg-[var(--sl-composer-bg)]">
      {suggest.trigger && (
        <ComposerSuggestPopover
          trigger={suggest.trigger}
          items={suggest.items}
          activeIndex={suggest.activeIndex}
          onSelect={editor.handleSelectSuggestion}
          onHover={suggest.setActiveIndex}
        />
      )}
      <SlackMessageEditor editor={editor} size="edit" toolbar />
      <div className="flex items-center justify-end gap-2 p-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded px-2.5 py-1 text-xs text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving || !draft.trim()}
          onClick={() => void commit()}
          className="rounded bg-[var(--sl-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-45"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}
