import { Hash, Lock, MessageSquare } from "lucide-react";
import { useState } from "react";
import { formatFileSize, formatSlackDate, initialsFrom } from "@/components/ui";
import { FileKindIcon } from "@/features/files/FileKindIcon";
import { FilePreviewModal } from "@/features/files/FilePreviewModal";
import { classifyFileKind } from "@/features/files/fileKind";
import { useUserProfileStore } from "@/lib/userProfileStore";
import { useAppStore } from "@/stores/useAppStore";
import type { Conversation, MessageFile, WorkspaceFileItem, WorkspaceUser } from "@/types";
import { HighlightedText } from "./HighlightedText";
import type { SearchEntityTab } from "./unifiedSearch";

interface UnifiedEntityResultsProps {
  workspaceId: string;
  activeTab: Exclude<SearchEntityTab, "messages">;
  tokens: string[];
  files: WorkspaceFileItem[];
  canvases: WorkspaceFileItem[];
  channels: Conversation[];
  people: WorkspaceUser[];
}

/** Renders Files, Canvases, Channels, or People search results in the unified search view. */
export function UnifiedEntityResults({
  workspaceId,
  activeTab,
  tokens,
  files,
  canvases,
  channels,
  people,
}: UnifiedEntityResultsProps) {
  const selectChannel = useAppStore((s) => s.selectChannel);
  const openDmWithUser = useAppStore((s) => s.openDmWithUser);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const openDrawer = useUserProfileStore((s) => s.openDrawer);
  const [previewFile, setPreviewFile] = useState<MessageFile | null>(null);

  if (activeTab === "files" || activeTab === "canvases") {
    const list = activeTab === "canvases" ? canvases : files;
    if (list.length === 0) {
      return (
        <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
          No matching {activeTab}.
        </div>
      );
    }
    return (
      <>
        <div className="mx-auto max-w-4xl space-y-2">
          {list.map((item) => (
            <button
              key={`${item.channelId}:${item.messageTs}:${item.file.id}`}
              type="button"
              data-search-file-card={item.file.id}
              onClick={() => setPreviewFile(item.file)}
              className="flex w-full items-center gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 text-left transition-colors hover:border-[var(--sl-link)]/60 hover:bg-[var(--sl-canvas-hover)]/50"
            >
              <FileKindIcon kind={classifyFileKind(item.file)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--sl-text-primary)]">
                  <HighlightedText text={item.file.title || item.file.name} tokens={tokens} />
                </p>
                <p className="truncate text-[11px] text-[var(--sl-text-muted)]">
                  {[
                    item.userName ? `Shared by ${item.userName}` : null,
                    item.createdAt ? formatSlackDate(`${item.createdAt}.000000`) : null,
                    item.file.filetype?.toUpperCase(),
                    formatFileSize(item.file.size),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </button>
          ))}
        </div>
        {previewFile && (
          <FilePreviewModal
            workspaceId={workspaceId}
            file={previewFile}
            files={list.map((i) => i.file)}
            onClose={() => setPreviewFile(null)}
          />
        )}
      </>
    );
  }

  if (activeTab === "channels") {
    if (channels.length === 0) {
      return (
        <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
          No matching channels.
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-4xl space-y-2">
        {channels.map((ch) => (
          <button
            key={ch.id}
            type="button"
            data-search-channel-card={ch.id}
            onClick={() => {
              setSearchOpen(false);
              void selectChannel(ch.id);
            }}
            className="flex w-full items-start gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 text-left transition-colors hover:border-[var(--sl-link)]/60 hover:bg-[var(--sl-canvas-hover)]/50"
          >
            <span className="mt-0.5 text-[var(--sl-text-muted)]">
              {ch.conversationType === "private_channel" ? (
                <Lock className="h-4 w-4" />
              ) : (
                <Hash className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-[var(--sl-text-primary)]">
                  <HighlightedText text={ch.name} tokens={tokens} />
                </span>
                {ch.isExtShared && (
                  <span className="rounded bg-[var(--sl-badge-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sl-link)]">
                    EXT
                  </span>
                )}
              </div>
              {(ch.topic || ch.purpose) && (
                <p className="mt-0.5 truncate text-xs text-[var(--sl-text-muted)]">
                  <HighlightedText text={ch.topic || ch.purpose || ""} tokens={tokens} />
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    );
  }

  if (people.length === 0) {
    return (
      <div className="py-16 text-center text-xs text-[var(--sl-text-muted)]">
        No matching people.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-2">
      {people.map((u) => {
        const name = u.displayName || u.realName || u.username || u.id;
        return (
          <div
            key={u.id}
            data-search-person-card={u.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3"
          >
            <button
              type="button"
              onClick={(event) => {
                event.currentTarget.focus();
                openDrawer({
                  workspaceId,
                  userId: u.id,
                  fallbackName: name,
                  fallbackAvatar: u.avatarUrl,
                });
              }}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              {u.avatarUrl ? (
                <img
                  src={u.avatarUrl}
                  alt={name}
                  className="h-9 w-9 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--sl-badge-bg)] text-xs font-bold text-[var(--sl-text-primary)]">
                  {initialsFrom(name)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--sl-text-primary)] hover:underline">
                  <HighlightedText text={name} tokens={tokens} />
                </p>
                {u.username && (
                  <p className="truncate text-xs text-[var(--sl-text-muted)]">@{u.username}</p>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                void openDmWithUser(u.id);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Message
            </button>
          </div>
        );
      })}
    </div>
  );
}
