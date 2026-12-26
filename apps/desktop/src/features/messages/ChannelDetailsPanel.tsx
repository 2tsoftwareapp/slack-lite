import { useState } from "react";
import { Hash, Lock, MessageSquare, RefreshCw, Users, X } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { formatConversationName } from "@/features/channels/formatConversationName";
import { useKeyListener } from "@/hooks/useKeyListener";
import { useResizablePanel } from "@/hooks/useResizablePanel";
import { KEYS } from "@/lib/keyboard";
import { tauriApi } from "@/services/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation } from "@/types";
import { ChannelAdminSection } from "./ChannelAdminSection";
import { ChannelConnectSection } from "./ChannelConnectSection";
import { ChannelMembersSection } from "./ChannelMembersSection";
import { ChannelMetaField } from "./ChannelMetaField";
import { ChannelNotificationsSection } from "./ChannelNotificationsSection";

interface ChannelDetailsPanelProps {
  channel: Conversation;
  messageCount: number;
  onSync: () => void;
  onClose: () => void;
}

export function ChannelDetailsPanel({
  channel,
  messageCount,
  onSync,
  onClose,
}: ChannelDetailsPanelProps) {
  const { width, dragging, startResize, resetWidth } = useResizablePanel({
    storageKey: "slacklite:details-panel-width",
    defaultWidth: 320,
    minWidth: 260,
    maxWidth: 520,
    side: "right",
  });

  const [editingField, setEditingField] = useState<"topic" | "purpose" | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [savingField, setSavingField] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const canEditMeta = channel.conversationType !== "im";

  const startEditing = (field: "topic" | "purpose") => {
    setSaveError(null);
    setEditingField(field);
    setDraftValue(field === "topic" ? (channel.topic ?? "") : (channel.purpose ?? ""));
  };

  const handleSaveField = async () => {
    if (!editingField || savingField) return;
    setSavingField(true);
    setSaveError(null);
    try {
      const trimmed = draftValue.trim();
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
      setEditingField(null);
    } catch (err) {
      setSaveError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not save changes",
      );
    } finally {
      setSavingField(false);
    }
  };

  useKeyListener({
    key: KEYS.ESCAPE,
    allowInInput: true,
    handler: () => {
      if (editingField) setEditingField(null);
      else onClose();
    },
  });

  const displayName = formatConversationName(channel);
  const typeLabel =
    channel.conversationType === "private_channel"
      ? "Private channel"
      : channel.conversationType === "im"
        ? "Direct message"
        : channel.conversationType === "mpim"
          ? "Group direct message"
          : "Public channel";

  const Icon =
    channel.conversationType === "private_channel"
      ? Lock
      : channel.conversationType === "im"
        ? MessageSquare
        : channel.conversationType === "mpim"
          ? Users
          : Hash;

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize · Double-click to reset"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientX);
        }}
        onDoubleClick={resetWidth}
        className={`absolute top-0 -left-1 z-20 h-full w-2 cursor-col-resize transition-colors ${
          dragging ? "bg-[var(--sl-link)]/70" : "hover:bg-[var(--sl-link)]/50"
        }`}
      />
      <div className="flex h-12 items-center justify-between border-b border-[var(--sl-canvas-border)] px-4">
        <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Details</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        <div className="flex items-center gap-3">
          {channel.conversationType === "im" && channel.avatarUrl ? (
            <img
              src={channel.avatarUrl}
              alt={displayName}
              className="h-11 w-11 shrink-0 rounded-lg object-cover"
            />
          ) : channel.conversationType === "im" ? (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-sm font-bold text-[var(--sl-text-primary)]">
              {initialsFrom(displayName)}
            </div>
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-[var(--sl-text-primary)]">
              <Icon className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[var(--sl-text-primary)]">
              {displayName}
            </p>
            <p className="text-[11px] text-[var(--sl-text-muted)]">{typeLabel}</p>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
          <ChannelMetaField
            label="Topic"
            value={channel.topic}
            emptyLabel="No topic set"
            placeholder="Add a topic..."
            canEdit={canEditMeta}
            editing={editingField === "topic"}
            draft={draftValue}
            saving={savingField}
            onStartEdit={() => startEditing("topic")}
            onDraftChange={setDraftValue}
            onCancel={() => setEditingField(null)}
            onSave={() => void handleSaveField()}
          />

          <div className="border-t border-[var(--sl-canvas-border)] pt-2.5">
            <ChannelMetaField
              label="Description"
              value={channel.purpose}
              emptyLabel="No description"
              placeholder="Describe what this channel is about..."
              canEdit={canEditMeta}
              editing={editingField === "purpose"}
              draft={draftValue}
              saving={savingField}
              onStartEdit={() => startEditing("purpose")}
              onDraftChange={setDraftValue}
              onCancel={() => setEditingField(null)}
              onSave={() => void handleSaveField()}
            />
          </div>

          {saveError && (
            <p className="text-[11px] text-[var(--sl-danger-text)]">{saveError}</p>
          )}
          <div className="grid grid-cols-2 gap-2 border-t border-[var(--sl-canvas-border)] pt-2.5">
            <div>
              <p className="text-[11px] text-[var(--sl-text-muted)]">Channel ID</p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--sl-text-primary)]">
                {channel.id}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--sl-text-muted)]">
                {channel.numMembers ? "Members" : "Loaded msgs"}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--sl-text-primary)]">
                {channel.numMembers ?? messageCount}
              </p>
            </div>
          </div>
        </div>

        <ChannelNotificationsSection channel={channel} />

        <ChannelMembersSection channel={channel} />

        <ChannelConnectSection channel={channel} />

        <ChannelAdminSection channel={channel} />

        <button
          type="button"
          onClick={onSync}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-3 py-2 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Force sync latest messages &amp; files
        </button>
      </div>
    </aside>
  );
}
