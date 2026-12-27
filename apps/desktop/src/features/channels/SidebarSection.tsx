import { ChevronDown, ChevronRight, type LucideIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/components/ui";

interface SidebarSectionProps {
  title: string;
  icon?: LucideIcon;
  count: number;
  unreadCount?: number;
  mentionCount?: number;
  open: boolean;
  onToggle: () => void;
  onAdd?: () => void;
  addTitle?: string;
  onRename?: () => void;
  onDelete?: () => void;
  footerActionLabel?: string;
  onDropChannel?: (channelId: string) => void;
  collapsedChildren?: ReactNode;
  children: ReactNode;
}

export function SidebarSection({
  title,
  icon: Icon,
  count,
  unreadCount = 0,
  mentionCount = 0,
  open,
  onToggle,
  onAdd,
  addTitle,
  onRename,
  onDelete,
  footerActionLabel,
  onDropChannel,
  collapsedChildren,
  children,
}: SidebarSectionProps) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <section
      onDragOver={(e) => {
        if (!onDropChannel) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (!onDropChannel) return;
        e.preventDefault();
        setDragOver(false);
        const channelId = e.dataTransfer.getData("text/x-slacklite-channel");
        if (channelId) onDropChannel(channelId);
      }}
      className={cn(
        "mb-3 rounded-md transition-colors",
        dragOver && "bg-[var(--sl-sidebar-hover)] ring-1 ring-[var(--sl-link)]",
      )}
    >
      <div className="group flex items-center rounded-md pr-1 hover:bg-[var(--sl-sidebar-hover)]">
        <button
          type="button"
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center justify-between px-2 py-1 text-[13px] font-medium text-[var(--sl-sidebar-text-muted)] transition-colors group-hover:text-[var(--sl-sidebar-text)]"
        >
          <span className="flex min-w-0 items-center gap-2">
            {Icon ? (
              <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" />
            ) : open ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{title}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {!open && mentionCount > 0 ? (
              <span className="rounded-full bg-[var(--sl-presence-error)] px-1.5 font-mono text-[10px] font-bold text-white">
                {mentionCount}
              </span>
            ) : !open && unreadCount > 0 ? (
              <span className="h-2 w-2 rounded-full bg-[var(--sl-sidebar-text)]" />
            ) : null}
            {count > 0 && <span className="font-mono text-[10px] opacity-65">{count}</span>}
          </span>
        </button>

        {onRename && (
          <button
            type="button"
            title={`Rename ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onRename();
            }}
            className="rounded p-1 text-[var(--sl-sidebar-text-muted)] opacity-0 transition-opacity hover:text-[var(--sl-sidebar-text)] group-hover:opacity-100"
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}

        {onDelete && (
          <button
            type="button"
            title={`Delete ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded p-1 text-[var(--sl-sidebar-text-muted)] opacity-0 transition-opacity hover:text-[var(--sl-danger-text)] group-hover:opacity-100"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}

        {onAdd && (
          <button
            type="button"
            title={addTitle ?? `Add to ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onAdd();
            }}
            className="rounded p-1 text-[var(--sl-sidebar-text-muted)] opacity-0 transition-opacity hover:text-[var(--sl-sidebar-text)] group-hover:opacity-100"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open ? (
        <div className="mt-0.5 space-y-0.5 pl-1">
          {children}
          {onAdd && footerActionLabel && (
            <button
              type="button"
              onClick={onAdd}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] text-[var(--sl-sidebar-text-muted)] hover:bg-[var(--sl-sidebar-hover)] hover:text-[var(--sl-sidebar-text)]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span>{footerActionLabel}</span>
            </button>
          )}
        </div>
      ) : collapsedChildren ? (
        <div className="mt-0.5 space-y-0.5 pl-1">{collapsedChildren}</div>
      ) : null}
    </section>
  );
}
