import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { tauriApi } from "@/services/tauri";
import {
  ACCEPTED_EMOJI_TYPES,
  MAX_CUSTOM_EMOJI_BYTES,
  normalizeEmojiName,
  suggestEmojiNameFromFile,
  uploadEmojiSchema,
} from "./customEmojiSchema";

interface CustomEmojiUploadFormProps {
  workspaceId: string;
  onSaved: () => void;
  onClose: () => void;
}

export function CustomEmojiUploadForm({
  workspaceId,
  onSaved,
  onClose,
}: CustomEmojiUploadFormProps) {
  const [fileState, setFileState] = useState<{
    file: File | null;
    previewUrl: string | null;
    error: string | null;
  }>({ file: null, previewUrl: null, error: null });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (fileState.previewUrl) URL.revokeObjectURL(fileState.previewUrl);
    };
  }, [fileState.previewUrl]);

  const mutation = useMutation({
    mutationFn: async ({ name, file }: { name: string; file: File }) => {
      const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
      await tauriApi.addCustomEmoji(workspaceId, name, file.name, file.type || "image/png", bytes);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });

  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: uploadEmojiSchema },
    onSubmit: async ({ value }) => {
      if (!fileState.file) {
        setFileState((prev) => ({ ...prev, error: "Choose a PNG, JPG, GIF, or WebP image." }));
        return;
      }
      await mutation.mutateAsync({
        name: normalizeEmojiName(value.name),
        file: fileState.file,
      });
    },
  });

  const handleFileChange = (file: File | null) => {
    if (fileState.previewUrl) URL.revokeObjectURL(fileState.previewUrl);
    if (!file) {
      setFileState({ file: null, previewUrl: null, error: null });
      return;
    }
    if (!ACCEPTED_EMOJI_TYPES.includes(file.type as (typeof ACCEPTED_EMOJI_TYPES)[number])) {
      setFileState({
        file: null,
        previewUrl: null,
        error: "Only PNG, JPG, GIF, or WebP images are supported.",
      });
      return;
    }
    if (file.size > MAX_CUSTOM_EMOJI_BYTES) {
      setFileState({ file: null, previewUrl: null, error: "Image must be smaller than 512 KB." });
      return;
    }
    setFileState({ file, previewUrl: URL.createObjectURL(file), error: null });
    if (!form.state.values.name.trim()) {
      const suggested = suggestEmojiNameFromFile(file.name);
      if (suggested) form.setFieldValue("name", suggested);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-4 p-5 text-xs"
    >
      <div>
        <span className="mb-1.5 block font-semibold text-[var(--sl-text-primary)]">
          1. Upload an image
        </span>
        <input
          ref={fileInputRef}
          data-emoji-file-input="true"
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-3 rounded-lg border border-dashed border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-4 py-4 text-[var(--sl-text-secondary)] hover:border-[var(--sl-link)]"
        >
          {fileState.previewUrl ? (
            <>
              <img
                src={fileState.previewUrl}
                alt="Preview"
                className="h-8 w-8 rounded object-contain"
              />
              <img
                src={fileState.previewUrl}
                alt="Inline preview"
                className="h-5 w-5 rounded object-contain"
              />
              <span className="truncate font-medium text-[var(--sl-text-primary)]">
                {fileState.file?.name}
              </span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 text-[var(--sl-text-muted)]" />
              <span>Choose PNG, JPG, GIF, or WebP (max 512 KB)</span>
            </>
          )}
        </button>
        {fileState.error && (
          <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">{fileState.error}</p>
        )}
      </div>

      <form.Field name="name">
        {(field) => (
          <div>
            <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">
              2. Give it a name
            </label>
            <div className="flex items-center rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5">
              <span className="text-[var(--sl-text-muted)]">:</span>
              <input
                data-emoji-name-input="true"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="party_parrot"
                className="w-full bg-transparent px-1 font-mono text-xs text-[var(--sl-text-primary)] focus:outline-none"
              />
              <span className="text-[var(--sl-text-muted)]">:</span>
            </div>
            {field.state.meta.errors[0] && (
              <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                {field.state.meta.errors[0].message}
              </p>
            )}
          </div>
        )}
      </form.Field>

      {mutation.error instanceof Error && (
        <p className="text-[11px] text-[var(--sl-danger-text)]">{mutation.error.message}</p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-emoji-save-btn="true"
          disabled={mutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {mutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save Emoji
        </button>
      </div>
    </form>
  );
}
