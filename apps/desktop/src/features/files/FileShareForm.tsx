import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { Check, Loader2, Send } from "lucide-react";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { ChannelDropdown } from "./ChannelDropdown";
import { shareFileSchema } from "./fileActionsSchema";

interface FileShareFormProps {
  workspaceId: string;
  fileId: string;
  permalink: string | null;
}

/** Form to share a file into another channel or DM with an optional note. */
export function FileShareForm({ workspaceId, fileId, permalink }: FileShareFormProps) {
  const conversations = useAppStore((s) => s.conversations);
  const [sharedOk, setSharedOk] = useState(false);

  const shareMutation = useMutation({
    mutationFn: ({ channelId, comment }: { channelId: string; comment: string }) =>
      tauriApi.shareFileToChannel(workspaceId, fileId, channelId, comment || null, permalink),
    onSuccess: () => {
      setSharedOk(true);
      form.setFieldValue("comment", "");
      window.setTimeout(() => setSharedOk(false), 2200);
    },
  });

  const form = useForm({
    defaultValues: { channelId: conversations[0]?.id ?? "", comment: "" },
    validators: { onSubmit: shareFileSchema },
    onSubmit: async ({ value }) => {
      await shareMutation.mutateAsync(value);
    },
  });

  return (
    <form
      data-file-share-form="true"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-2.5 text-xs"
    >
      <p className="text-[11px] font-semibold text-[var(--sl-text-primary)]">Share to channel</p>
      <form.Field name="channelId">
        {(field) => (
          <div>
            <ChannelDropdown
              conversations={conversations}
              value={field.state.value}
              onChange={(id) => field.handleChange(id)}
            />
            {field.state.meta.errors[0] && (
              <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                {field.state.meta.errors[0].message}
              </p>
            )}
          </div>
        )}
      </form.Field>

      <form.Field name="comment">
        {(field) => (
          <input
            data-file-share-comment="true"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            placeholder="Add a note (optional)..."
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
          />
        )}
      </form.Field>

      {shareMutation.error instanceof Error && (
        <p className="text-[11px] text-[var(--sl-danger-text)]">{shareMutation.error.message}</p>
      )}

      <button
        type="submit"
        data-file-share-submit="true"
        disabled={shareMutation.isPending}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-2.5 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
      >
        {shareMutation.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : sharedOk ? (
          <Check className="h-3.5 w-3.5" />
        ) : (
          <Send className="h-3.5 w-3.5" />
        )}
        {sharedOk ? "Shared!" : "Share file"}
      </button>
    </form>
  );
}
