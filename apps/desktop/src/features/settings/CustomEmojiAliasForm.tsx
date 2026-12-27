import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { tauriApi } from "@/services/tauri";
import type { CustomEmojiEntry } from "@/types";
import { aliasEmojiSchema, normalizeEmojiName } from "./customEmojiSchema";

interface CustomEmojiAliasFormProps {
  workspaceId: string;
  existingEntries: CustomEmojiEntry[];
  onSaved: () => void;
  onClose: () => void;
}

export function CustomEmojiAliasForm({
  workspaceId,
  existingEntries,
  onSaved,
  onClose,
}: CustomEmojiAliasFormProps) {
  const mutation = useMutation({
    mutationFn: async ({ name, aliasFor }: { name: string; aliasFor: string }) => {
      await tauriApi.addCustomEmojiAlias(workspaceId, name, aliasFor);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });

  const form = useForm({
    defaultValues: { name: "", aliasFor: existingEntries[0]?.name ?? "" },
    validators: { onSubmit: aliasEmojiSchema },
    onSubmit: async ({ value }) => {
      await mutation.mutateAsync({
        name: normalizeEmojiName(value.name),
        aliasFor: normalizeEmojiName(value.aliasFor),
      });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-4 p-5 text-xs"
    >
      <form.Field name="aliasFor">
        {(field) => (
          <div>
            <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">
              Target emoji
            </label>
            <input
              data-emoji-alias-target="true"
              list="custom-emoji-targets"
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="shipit or tada"
              className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 font-mono text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
            />
            <datalist id="custom-emoji-targets">
              {existingEntries.slice(0, 80).map((e) => (
                <option key={e.name} value={e.name} />
              ))}
            </datalist>
            {field.state.meta.errors[0] && (
              <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                {field.state.meta.errors[0].message}
              </p>
            )}
          </div>
        )}
      </form.Field>

      <form.Field name="name">
        {(field) => (
          <div>
            <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">
              New alias name
            </label>
            <div className="flex items-center rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5">
              <span className="text-[var(--sl-text-muted)]">:</span>
              <input
                data-emoji-alias-name="true"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="launch"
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
          data-emoji-alias-save-btn="true"
          disabled={mutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-3.5 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {mutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Create Alias
        </button>
      </div>
    </form>
  );
}
