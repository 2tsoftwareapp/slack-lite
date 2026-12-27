import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";
import { ChannelMetaField } from "./ChannelMetaField";
import { ChannelNotificationsSection } from "./ChannelNotificationsSection";

interface ChannelAboutTabProps {
  channel: Conversation;
  messageCount: number;
  onSync: () => void;
}

interface MetaEditState {
  field: "topic" | "purpose" | null;
  draft: string;
  saving: boolean;
  error: string | null;
}

/** About tab inside ChannelDetailsPanel: Topic, Description, Channel ID, Notifications, and Sync. */
export function ChannelAboutTab({ channel, messageCount, onSync }: ChannelAboutTabProps) {
  const [meta, setMeta] = useState<MetaEditState>({
    field: null,
    draft: "",
    saving: false,
    error: null,
  });

  const canEditMeta = channel.conversationType !== "im";

  const startEditing = (field: "topic" | "purpose") => {
    setMeta({
      field,
      draft: field === "topic" ? (channel.topic ?? "") : (channel.purpose ?? ""),
      saving: false,
      error: null,
    });
  };

  const handleSaveField = async () => {
    if (!meta.field || meta.saving) return;
    const editingField = meta.field;
    setMeta((prev) => ({ ...prev, saving: true, error: null }));
    try {
      const trimmed = meta.draft.trim();
      const updated =
        editingField === "topic"
          ? await tauriApi.setChannelTopic(channel.workspaceId, channel.id, trimmed)
          : await tauriApi.setChannelPurpose(channel.workspaceId, channel.id, trimmed);
      useAppStore.setState((state) => ({
        conversations: state.conversations.map((c) =>
          c.id === channel.id
            ? {
                ...c,
                ...(editingField === "topic"
                  ? { topic: updated || null }
                  : { purpose: updated || null }),
              }
            : c,
        ),
      }));
      setMeta({ field: null, draft: "", saving: false, error: null });
    } catch (err) {
      setMeta((prev) => ({
        ...prev,
        saving: false,
        error:
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Could not save changes",
      }));
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
        <ChannelMetaField
          label="Topic"
          value={channel.topic}
          emptyLabel="No topic set"
          placeholder="Add a topic..."
          canEdit={canEditMeta}
          editing={meta.field === "topic"}
          draft={meta.draft}
          saving={meta.saving}
          onStartEdit={() => startEditing("topic")}
          onDraftChange={(draft) => setMeta((prev) => ({ ...prev, draft }))}
          onCancel={() => setMeta((prev) => ({ ...prev, field: null }))}
          onSave={() => void handleSaveField()}
        />
        <div className="border-t border-[var(--sl-canvas-border)] pt-2.5">
          <ChannelMetaField
            label="Description"
            value={channel.purpose}
            emptyLabel="No description"
            placeholder="Describe what this channel is about..."
            canEdit={canEditMeta}
            editing={meta.field === "purpose"}
            draft={meta.draft}
            saving={meta.saving}
            onStartEdit={() => startEditing("purpose")}
            onDraftChange={(draft) => setMeta((prev) => ({ ...prev, draft }))}
            onCancel={() => setMeta((prev) => ({ ...prev, field: null }))}
            onSave={() => void handleSaveField()}
          />
        </div>
        {meta.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{meta.error}</p>}
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--sl-canvas-border)] pt-2.5">
          <div>
            <p className="text-[11px] text-[var(--sl-text-muted)]">Channel ID</p>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--sl-text-primary)]">
              {channel.id}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--sl-text-muted)]">Loaded msgs</p>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--sl-text-primary)]">
              {messageCount}
            </p>
          </div>
        </div>
      </div>

      <ChannelNotificationsSection channel={channel} />

      <button
        type="button"
        onClick={onSync}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Force sync latest messages &amp; files
      </button>
    </div>
  );
}
