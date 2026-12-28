import { useState } from "react";

const draftFallback = new Map<string, string>();

export function useThreadComposerDraft(workspaceId: string, channelId: string, threadTs: string) {
  const draftKey = `slacklite:thread-draft:${JSON.stringify([workspaceId, channelId, threadTs])}`;
  const [initialDraft] = useState(() => {
    try {
      return draftFallback.get(draftKey) ?? localStorage.getItem(draftKey) ?? "";
    } catch {
      return "";
    }
  });

  const onDraftChange = (text: string) => {
    try {
      if (text) localStorage.setItem(draftKey, text);
      else localStorage.removeItem(draftKey);
      draftFallback.delete(draftKey);
    } catch (error) {
      draftFallback.set(draftKey, text);
      console.warn("Could not persist thread draft", error);
    }
  };

  return { initialDraft, onDraftChange };
}
