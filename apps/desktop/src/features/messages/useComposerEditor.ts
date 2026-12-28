import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createComposerDraftSave } from "./composerDraftSave";
import { useSlackMessageEditor } from "./useSlackMessageEditor";

interface UseComposerEditorOptions {
  initialDraft: string;
  placeholder: string;
  customEmojis: Record<string, string> | null;
  onDraftChange?: (text: string) => void;
  onFilePasted: (file: File) => void;
}

// Composer instances are keyed by conversation so their history and drafts stay scoped.
export function useComposerEditor({
  initialDraft,
  placeholder,
  customEmojis,
  onDraftChange,
  onFilePasted,
}: UseComposerEditorOptions) {
  const [draft, setDraft] = useState(initialDraft);
  const [draftSave] = useState(createComposerDraftSave);
  const latestDraft = useRef(initialDraft);
  const locallyEdited = useRef(false);

  const editor = useSlackMessageEditor({
    initialDraft,
    placeholder,
    customEmojis,
    onFilePasted,
    onChange: (text) => {
      locallyEdited.current = true;
      latestDraft.current = text;
      setDraft(text);
      if (onDraftChange) draftSave.schedule(() => onDraftChange(text));
    },
  });
  const { tiptap } = editor;

  const hydrate = useEffectEvent(() => {
    if (!tiptap || locallyEdited.current || initialDraft === latestDraft.current) return;
    latestDraft.current = initialDraft;
    setDraft(initialDraft);
    editor.replaceDraft(initialDraft);
  });
  useEffect(() => draftSave.flush, [draftSave]);
  useEffect(() => hydrate(), [initialDraft, tiptap]);

  const resetEditor = (expected?: string) => {
    if (expected !== undefined && expected !== latestDraft.current) return;
    draftSave.cancel();
    editor.replaceDraft("");
    locallyEdited.current = true;
    latestDraft.current = "";
    setDraft("");
    onDraftChange?.("");
  };

  return { ...editor, draft, getDraft: () => latestDraft.current, resetEditor };
}
