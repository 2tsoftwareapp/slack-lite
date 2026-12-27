import {
  Bookmark,
  FileEdit,
  FileText,
  Home,
  ListChecks,
  MessageSquare,
  Pin,
  Plus,
} from "lucide-react";
import { cn } from "@/components/ui";
import { useI18n } from "@/lib/i18n/i18nStore";
import type { TranslationKey } from "@/lib/i18n/translations";
import type { CanvasDocument } from "@/types";

export type ChannelSubTab =
  "app_home" | "messages" | "canvas" | "lists" | "files" | "pins" | "bookmarks";

interface ChannelSubTabsProps {
  activeTab: ChannelSubTab;
  showAppHome?: boolean;
  canvases?: CanvasDocument[];
  activeCanvasId?: string | null;
  onSelect: (tab: ChannelSubTab) => void;
  onSelectCanvas?: (canvasId: string | null) => void;
}

const CORE_TABS: ReadonlyArray<{
  id: ChannelSubTab;
  labelKey: TranslationKey;
  icon: typeof MessageSquare;
}> = [
  { id: "messages", labelKey: "tabs.messages", icon: MessageSquare },
  { id: "files", labelKey: "tabs.files", icon: FileText },
  { id: "pins", labelKey: "tabs.pins", icon: Pin },
  { id: "bookmarks", labelKey: "tabs.bookmarks", icon: Bookmark },
  { id: "lists", labelKey: "tabs.lists", icon: ListChecks },
];

export function ChannelSubTabs({
  activeTab,
  showAppHome,
  canvases = [],
  activeCanvasId,
  onSelect,
  onSelectCanvas,
}: ChannelSubTabsProps) {
  const { t } = useI18n();
  const visibleTabs = showAppHome
    ? [{ id: "app_home" as const, labelKey: "tabs.home" as const, icon: Home }, ...CORE_TABS]
    : CORE_TABS;

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-4">
      {visibleTabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            data-channel-subtab={tab.id}
            onClick={() => onSelect(tab.id)}
            className={cn(
              "relative inline-flex h-full shrink-0 items-center gap-1.5 px-2.5 text-xs font-medium transition-colors",
              active
                ? "text-[var(--sl-text-primary)]"
                : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{t(tab.labelKey)}</span>
            {active && (
              <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-t bg-[var(--sl-link)]" />
            )}
          </button>
        );
      })}

      {canvases.map((canvas) => {
        const active = activeTab === "canvas" && activeCanvasId === canvas.id;
        return (
          <button
            key={canvas.id}
            type="button"
            data-canvas-tab-id={canvas.id}
            title={canvas.title}
            onClick={() => {
              onSelectCanvas?.(canvas.id);
              onSelect("canvas");
            }}
            className={cn(
              "relative inline-flex h-full max-w-[200px] shrink-0 items-center gap-1.5 px-2.5 text-xs font-medium transition-colors",
              active
                ? "text-[var(--sl-text-primary)]"
                : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
            )}
          >
            <FileEdit className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{canvas.title}</span>
            {active && (
              <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-t bg-[var(--sl-link)]" />
            )}
          </button>
        );
      })}

      <button
        type="button"
        data-channel-subtab="canvas"
        title={canvases.length > 0 ? "Add new canvas" : "Canvas"}
        onClick={() => {
          onSelectCanvas?.(canvases.length > 0 ? "__new__" : null);
          onSelect("canvas");
        }}
        className={cn(
          "relative inline-flex h-full shrink-0 items-center gap-1 px-2 text-xs font-medium transition-colors",
          activeTab === "canvas" && (!activeCanvasId || activeCanvasId === "__new__")
            ? "text-[var(--sl-text-primary)]"
            : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]",
        )}
      >
        {canvases.length > 0 ? (
          <Plus className="h-3.5 w-3.5" />
        ) : (
          <>
            <FileEdit className="h-3.5 w-3.5" />
            <span>Canvas</span>
          </>
        )}
        {activeTab === "canvas" && (!activeCanvasId || activeCanvasId === "__new__") && (
          <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-t bg-[var(--sl-link)]" />
        )}
      </button>
    </div>
  );
}
