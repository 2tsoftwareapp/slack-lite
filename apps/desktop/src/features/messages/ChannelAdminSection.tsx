import { useState } from "react";
import { Archive, ArchiveRestore, Hash, Loader2, Lock, Pencil } from "lucide-react";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";

interface ChannelAdminSectionProps {
  channel: Conversation;
}

/** Rename, Public <-> Private conversion, and Archive / Unarchive controls for channels. */
export function ChannelAdminSection({ channel }: ChannelAdminSectionProps) {
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(channel.name);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (channel.conversationType !== "public_channel" && channel.conversationType !== "private_channel") {
    return null;
  }

  const isPrivate = channel.conversationType === "private_channel";

  const patchLocalChannel = (patch: Partial<Conversation>) => {
    useAppStore.setState((state) => ({
      conversations: state.conversations.map((c) => (c.id === channel.id ? { ...c, ...patch } : c)),
    }));
  };

  const runAction = async (key: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Channel update failed",
      );
    } finally {
      setBusy(null);
    }
  };

  const handleRename = () =>
    void runAction("rename", async () => {
      const updated = await tauriApi.renameChannel(channel.workspaceId, channel.id, nameDraft);
      patchLocalChannel({ name: updated.name });
      setRenaming(false);
    });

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
        setConfirmArchive(false);
      }
    });

  return (
    <div className="space-y-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
      <p className="text-[11px] font-semibold text-[var(--sl-text-muted)]">Channel settings</p>

      {renaming ? (
        <div className="space-y-2">
          <input
            autoFocus
            type="text"
            maxLength={80}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="new-channel-name"
            className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setRenaming(false)}
              className="rounded px-2 py-1 text-[11px] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!nameDraft.trim() || busy !== null}
              onClick={handleRename}
              className="inline-flex items-center gap-1 rounded bg-[var(--sl-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sl-accent-fg)] disabled:opacity-50"
            >
              {busy === "rename" && <Loader2 className="h-3 w-3 animate-spin" />}
              Save name
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setNameDraft(channel.name);
            setError(null);
            setRenaming(true);
          }}
          className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <Pencil className="h-3.5 w-3.5 text-[var(--sl-text-muted)]" />
          Rename channel
        </button>
      )}

      <button
        type="button"
        disabled={busy !== null}
        onClick={handleConvertVisibility}
        className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
      >
        {busy === "visibility" ? (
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
          disabled={busy !== null}
          onClick={handleToggleArchive}
          className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-presence-online)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
        >
          {busy === "archive" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArchiveRestore className="h-3.5 w-3.5" />
          )}
          Unarchive channel
        </button>
      ) : confirmArchive ? (
        <div className="space-y-1.5 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-danger-bg)] p-2">
          <p className="text-[11px] text-[var(--sl-danger-text)]">
            Archive #{channel.name}? Members won&apos;t be able to post new messages.
          </p>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmArchive(false)}
              className="rounded px-2 py-1 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleToggleArchive}
              className="inline-flex items-center gap-1 rounded bg-[var(--sl-presence-error)] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              {busy === "archive" && <Loader2 className="h-3 w-3 animate-spin" />}
              Confirm archive
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setConfirmArchive(true);
          }}
          className="flex w-full items-center gap-2 rounded-md border border-[var(--sl-danger-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-danger-text)] hover:bg-[var(--sl-danger-bg)]"
        >
          <Archive className="h-3.5 w-3.5" />
          Archive channel
        </button>
      )}

      {error && <p className="text-[11px] text-[var(--sl-danger-text)]">{error}</p>}
    </div>
  );
}
