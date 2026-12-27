import { useForm } from "@tanstack/react-form";
import { Archive, ArchiveRestore, Hash, Loader2, Lock, Pencil } from "lucide-react";
import { useState } from "react";
import { renameChannelSchema } from "@/lib/formSchemas";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";

interface ChannelAdminSectionProps {
  channel: Conversation;
}

interface AdminUiState {
  mode: "idle" | "rename" | "confirmArchive";
  busy: string | null;
  error: string | null;
}

/** Rename (TanStack Form + Zod), Public <-> Private conversion, and Archive controls. */
export function ChannelAdminSection({ channel }: ChannelAdminSectionProps) {
  const [ui, setUi] = useState<AdminUiState>({ mode: "idle", busy: null, error: null });

  const renameForm = useForm({
    defaultValues: { name: channel.name },
    validators: { onSubmit: renameChannelSchema },
    onSubmit: async ({ value }) => {
      setUi((prev) => ({ ...prev, busy: "rename", error: null }));
      try {
        const updated = await tauriApi.renameChannel(channel.workspaceId, channel.id, value.name);
        patchLocalChannel({ name: updated.name });
        setUi({ mode: "idle", busy: null, error: null });
      } catch (err) {
        setUi((prev) => ({
          ...prev,
          busy: null,
          error:
            err && typeof err === "object" && "message" in err
              ? String((err as { message: unknown }).message)
              : "Channel rename failed",
        }));
      }
    },
  });

  if (
    channel.conversationType !== "public_channel" &&
    channel.conversationType !== "private_channel"
  ) {
    return null;
  }

  const isPrivate = channel.conversationType === "private_channel";

  const patchLocalChannel = (patch: Partial<Conversation>) => {
    useAppStore.setState((state) => ({
      conversations: state.conversations.map((c) => (c.id === channel.id ? { ...c, ...patch } : c)),
    }));
  };

  const runAction = async (key: string, fn: () => Promise<void>) => {
    if (ui.busy) return;
    setUi((prev) => ({ ...prev, busy: key, error: null }));
    try {
      await fn();
      setUi((prev) => ({ ...prev, busy: null }));
    } catch (err) {
      setUi((prev) => ({
        ...prev,
        busy: null,
        error:
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Channel update failed",
      }));
    }
  };

  const handleConvertVisibility = () =>
    void runAction("visibility", async () => {
      if (isPrivate) {
        await tauriApi.convertChannelToPublic(channel.workspaceId, channel.id);
        patchLocalChannel({ conversationType: "public_channel" });
      } else {
        await tauriApi.convertChannelToPrivate(channel.workspaceId, channel.id);
        patchLocalChannel({ conversationType: "private_channel" });
      }
    });

  const handleToggleArchive = () =>
    void runAction("archive", async () => {
      if (channel.isArchived) {
        await tauriApi.unarchiveChannel(channel.workspaceId, channel.id);
        patchLocalChannel({ isArchived: false });
      } else {
        await tauriApi.archiveChannel(channel.workspaceId, channel.id);
        patchLocalChannel({ isArchived: true });
        setUi((prev) => ({ ...prev, mode: "idle" }));
      }
    });

  return (
    <div className="space-y-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
      <p className="text-[11px] font-semibold text-[var(--sl-text-muted)]">Channel settings</p>

      {ui.mode === "rename" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void renameForm.handleSubmit();
          }}
          className="space-y-2"
        >
          <renameForm.Field name="name">
            {(field) => (
              <div>
                <input
                  autoFocus
                  type="text"
                  maxLength={80}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="new-channel-name"
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                {field.state.meta.errors[0] && (
                  <p className="mt-0.5 text-[11px] text-[var(--sl-danger-text)]">
                    {field.state.meta.errors[0].message}
                  </p>
                )}
              </div>
            )}
          </renameForm.Field>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              disabled={ui.busy !== null}
              onClick={() => setUi((prev) => ({ ...prev, mode: "idle", error: null }))}
              className="rounded px-2 py-1 text-[11px] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={ui.busy !== null}
              className="inline-flex items-center gap-1 rounded bg-[var(--sl-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sl-accent-fg)] disabled:opacity-50"
            >
              {ui.busy === "rename" && <Loader2 className="h-3 w-3 animate-spin" />}
              Save name
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            renameForm.reset({ name: channel.name });
            setUi({ mode: "rename", busy: null, error: null });
          }}
          className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <Pencil className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          Rename channel
        </button>
      )}

      <button
        type="button"
        disabled={ui.busy !== null}
        onClick={handleConvertVisibility}
        className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
      >
        {ui.busy === "visibility" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : isPrivate ? (
          <Hash className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        ) : (
          <Lock className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
        )}
        {isPrivate ? "Convert to public channel" : "Convert to private channel"}
      </button>

      {channel.isArchived ? (
        <button
          type="button"
          disabled={ui.busy !== null}
          onClick={handleToggleArchive}
          className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-presence-online)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          {ui.busy === "archive" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArchiveRestore className="h-3.5 w-3.5" />
          )}
          Unarchive channel
        </button>
      ) : ui.mode === "confirmArchive" ? (
        <div className="space-y-1.5 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] p-2">
          <p className="text-[11px] text-[var(--sl-danger-text)]">
            Archive #{channel.name}? Members won&apos;t be able to post new messages.
          </p>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setUi((prev) => ({ ...prev, mode: "idle" }))}
              className="rounded px-2 py-1 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={ui.busy !== null}
              onClick={handleToggleArchive}
              className="inline-flex items-center gap-1 rounded bg-[var(--sl-presence-error)] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              {ui.busy === "archive" && <Loader2 className="h-3 w-3 animate-spin" />}
              Confirm archive
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setUi({ mode: "confirmArchive", busy: null, error: null })}
          className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
        >
          <Archive className="h-3.5 w-3.5" />
          Archive channel
        </button>
      )}

      {ui.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{ui.error}</p>}
    </div>
  );
}
