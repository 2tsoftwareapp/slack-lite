import { useState } from "react";
import { ImagePlus, Link2, X } from "lucide-react";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import type { CustomEmojiEntry } from "@/types";
import { CustomEmojiAliasForm } from "./CustomEmojiAliasForm";
import { CustomEmojiUploadForm } from "./CustomEmojiUploadForm";

interface CustomEmojiModalProps {
  workspaceId: string;
  initialMode: "upload" | "alias";
  existingEntries: CustomEmojiEntry[];
  onSaved: () => void;
  onClose: () => void;
}

export function CustomEmojiModal({
  workspaceId,
  initialMode,
  existingEntries,
  onSaved,
  onClose,
}: CustomEmojiModalProps) {
  const [mode, setMode] = useState<"upload" | "alias">(initialMode);
  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: () => onClose() });

  return (
    <div
      data-custom-emoji-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Add custom emoji</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-[var(--sl-canvas-border)] px-5 pt-2.5 text-xs">
          {(["upload", "alias"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              data-emoji-modal-tab={tab}
              onClick={() => setMode(tab)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 font-medium transition-colors ${
                mode === tab
                  ? "border-[var(--sl-link)] text-[var(--sl-text-primary)]"
                  : "border-transparent text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
              }`}
            >
              {tab === "upload" ? (
                <ImagePlus className="h-3.5 w-3.5" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              {tab === "upload" ? "Upload image" : "Add alias"}
            </button>
          ))}
        </div>

        {mode === "upload" ? (
          <CustomEmojiUploadForm workspaceId={workspaceId} onSaved={onSaved} onClose={onClose} />
        ) : (
          <CustomEmojiAliasForm
            workspaceId={workspaceId}
            existingEntries={existingEntries}
            onSaved={onSaved}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}
