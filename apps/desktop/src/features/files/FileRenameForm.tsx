import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { FileDetailsInfo } from "@/types";
import { renameFileSchema } from "./fileActionsSchema";

interface FileRenameFormProps {
  workspaceId: string;
  fileId: string;
  initialTitle: string;
  onRenamed: (newTitle: string) => void;
  onCancel: () => void;
}

/** Inline TanStack Form + Zod rename form for own files in File Details. */
export function FileRenameForm({
  workspaceId,
  fileId,
  initialTitle,
  onRenamed,
  onCancel,
}: FileRenameFormProps) {
  const qc = useQueryClient();

  const renameMutation = useMutation({
    mutationFn: (title: string) => tauriApi.renameFile(workspaceId, fileId, title),
    onSuccess: (nextTitle) => {
      qc.setQueryData<FileDetailsInfo>(queryKeys.fileDetails(workspaceId, fileId), (prev) =>
        prev ? { ...prev, title: nextTitle } : prev,
      );
      void qc.invalidateQueries({ queryKey: queryKeys.fileDetails(workspaceId, fileId) });
      onRenamed(nextTitle);
    },
  });

  const form = useForm({
    defaultValues: { title: initialTitle },
    validators: { onSubmit: renameFileSchema },
    onSubmit: async ({ value }) => {
      await renameMutation.mutateAsync(value.title.trim());
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-1.5"
    >
      <form.Field name="title">
        {(field) => (
          <div>
            <input
              data-file-rename-input="true"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              className="w-full rounded-md border border-[var(--sl-link)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-xs text-[var(--sl-text-primary)] focus:outline-none"
            />
            {field.state.meta.errors[0] && (
              <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                {field.state.meta.errors[0].message}
              </p>
            )}
          </div>
        )}
      </form.Field>
      {renameMutation.error instanceof Error && (
        <p className="text-[11px] text-[var(--sl-danger-text)]">{renameMutation.error.message}</p>
      )}
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[var(--sl-canvas-border)] px-2 py-1 text-[11px] text-[var(--sl-text-muted)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-file-rename-save="true"
          disabled={renameMutation.isPending}
          className="rounded bg-[var(--sl-accent)] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
        >
          Save
        </button>
      </div>
    </form>
  );
}
