import { ArrowDown, History, MessageSquare } from "lucide-react";
import { Activity } from "react";
import { CatchupSummaryPanel } from "@/features/ai-catchup/CatchupSummaryPanel";
import { WorkflowsModal } from "@/features/workflows/WorkflowsModal";
import type { CommandError, Conversation, Message } from "@/types";
import { ChannelDetailsPanel } from "./ChannelDetailsPanel";
import { ExportArchiveModal } from "./ExportArchiveModal";
import { ForwardMessageDialog } from "./ForwardMessageDialog";
import { MessageErrorBanner } from "./MessageErrorBanner";

export function MessageEmptyState({
  error,
  onReimport,
}: {
  error: CommandError | null;
  onReimport: () => void;
}) {
  return (
    <main className="flex flex-1 flex-col bg-[var(--sl-canvas-bg)]">
      {error && <MessageErrorBanner error={error} onReimport={onReimport} />}
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <MessageSquare className="mb-3 h-8 w-8 text-[var(--sl-text-muted)]" />
        <p className="text-sm font-semibold text-[var(--sl-text-primary)]">
          Select a channel or direct message
        </p>
        <p className="mt-1 text-xs text-[var(--sl-text-muted)]">
          Messages sync live from Slack and archive permanently in local SQLite.
        </p>
      </div>
    </main>
  );
}

export function MessageJumpButton({
  hasNewer,
  showScrollBottom,
  onReloadLatest,
  onScrollBottom,
}: {
  hasNewer: boolean;
  showScrollBottom: boolean;
  onReloadLatest: () => void;
  onScrollBottom: () => void;
}) {
  if (hasNewer) {
    return (
      <div className="absolute right-6 bottom-28 z-20">
        <button
          type="button"
          onClick={onReloadLatest}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-link)] bg-[var(--sl-canvas-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-text-primary)] shadow-md hover:bg-[var(--sl-canvas-hover)]"
        >
          <History className="h-3.5 w-3.5 text-[var(--sl-link)]" />
          Viewing older messages · Jump to latest
        </button>
      </div>
    );
  }
  if (!showScrollBottom) return null;

  return (
    <button
      type="button"
      onClick={onScrollBottom}
      className="absolute right-6 bottom-28 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sl-text-primary)] shadow-md hover:border-[var(--sl-link)]"
    >
      <ArrowDown className="h-3.5 w-3.5" />
      Jump to latest
    </button>
  );
}

export function MessagePaneSidePanels({
  workspaceId,
  channel,
  channelLabel,
  messages,
  detailsOpen,
  exportOpen,
  forwardingMsg,
  onSync,
  onCloseDetails,
  onCloseExport,
  onCloseForward,
  onCloseWorkflows,
  onCloseCatchup,
  onOpenSettings,
}: {
  workspaceId: string | null;
  channel: Conversation;
  channelLabel: string;
  messages: Message[];
  detailsOpen: boolean;
  exportOpen: boolean;
  forwardingMsg: Message | null;
  onSync: () => void;
  onCloseDetails: () => void;
  onCloseExport: () => void;
  onCloseForward: () => void;
  onCloseWorkflows?: () => void;
  onCloseCatchup?: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <>
      <Activity mode={detailsOpen ? "visible" : "hidden"}>
        <ChannelDetailsPanel
          channel={channel}
          messageCount={messages.length}
          onSync={onSync}
          onClose={onCloseDetails}
        />
      </Activity>
      {exportOpen && workspaceId && (
        <ExportArchiveModal
          workspaceId={workspaceId}
          channelId={channel.id}
          channelLabel={channelLabel}
          onClose={onCloseExport}
        />
      )}
      {forwardingMsg && (
        <ForwardMessageDialog
          message={forwardingMsg}
          sourceChannelName={channelLabel}
          onClose={onCloseForward}
        />
      )}
      {onCloseWorkflows && workspaceId && (
        <WorkflowsModal
          workspaceId={workspaceId}
          channelId={channel.id}
          channelLabel={channelLabel}
          onClose={onCloseWorkflows}
        />
      )}

      {onCloseCatchup && (
        <CatchupSummaryPanel
          scopeLabel={channelLabel}
          messages={messages.map((m) => ({
            author: m.userName || m.userId || "User",
            text: m.text,
            ts: m.ts,
          }))}
          onOpenSettings={onOpenSettings}
          onClose={onCloseCatchup}
        />
      )}
    </>
  );
}
