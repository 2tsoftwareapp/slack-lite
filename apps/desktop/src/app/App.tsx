import { Loader2 } from "lucide-react";
import { Activity, lazy, Suspense } from "react";
import { A11yLiveRegion } from "@/features/a11y/A11yLiveRegion";
import { AppModalHost } from "@/features/apps/AppModalHost";
import { ChannelSidebar } from "@/features/channels/ChannelSidebar";
import { NotificationToastHost } from "@/features/layout/NotificationToastHost";
import { TopNavBar } from "@/features/layout/TopNavBar";
import { MessagePane } from "@/features/messages/MessagePane";
import { SplitChannelPane } from "@/features/messages/SplitChannelPane";
import { UserProfileHost } from "@/features/profile/UserProfileHost";
import { BrowseChannelsModal } from "@/features/sidebar-views/BrowseChannelsModal";
import { NewDmModal } from "@/features/sidebar-views/NewDmModal";
import { ThreadPanel } from "@/features/threads/ThreadPanel";
import { WorkspaceRail } from "@/features/workspace/WorkspaceRail";
import { useSplitViewStore } from "@/lib/splitViewStore";
import { useAppStore } from "@/stores/useAppStore";
import { useAppLifecycle } from "./useAppLifecycle";
import { useGlobalShortcuts } from "./useGlobalShortcuts";
import { sidebarMaxWidthWithAuxiliary, useShellWidthBudget } from "./useShellWidthBudget";

const SearchResultsView = lazy(() =>
  import("@/features/search/SearchResultsView").then((m) => ({ default: m.SearchResultsView })),
);
const SessionImportView = lazy(() =>
  import("@/features/session-import/SessionImportView").then((m) => ({
    default: m.SessionImportView,
  })),
);
const SettingsView = lazy(() =>
  import("@/features/settings/SettingsView").then((m) => ({ default: m.SettingsView })),
);
const ResourceMonitorView = lazy(() =>
  import("@/features/monitor/ResourceMonitorView").then((m) => ({
    default: m.ResourceMonitorView,
  })),
);
const UnreadsView = lazy(() =>
  import("@/features/sidebar-views/UnreadsView").then((m) => ({ default: m.UnreadsView })),
);
const ThreadsOverview = lazy(() =>
  import("@/features/sidebar-views/ThreadsOverview").then((m) => ({ default: m.ThreadsOverview })),
);
const DraftsView = lazy(() =>
  import("@/features/sidebar-views/DraftsView").then((m) => ({ default: m.DraftsView })),
);
const DmsView = lazy(() =>
  import("@/features/sidebar-views/DmsAndActivityView").then((m) => ({ default: m.DmsView })),
);
const ActivityView = lazy(() =>
  import("@/features/sidebar-views/DmsAndActivityView").then((m) => ({ default: m.ActivityView })),
);
const FilesView = lazy(() =>
  import("@/features/sidebar-views/FilesView").then((m) => ({ default: m.FilesView })),
);
const SavedView = lazy(() =>
  import("@/features/sidebar-views/SavedView").then((m) => ({ default: m.SavedView })),
);
const DirectoriesView = lazy(() =>
  import("@/features/sidebar-views/DirectoriesView").then((m) => ({ default: m.DirectoriesView })),
);

export function App() {
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const activePanel = useAppStore((s) => s.activePanel);
  const searchOpen = useAppStore((s) => s.searchOpen);
  const railView = useAppStore((s) => s.railView);
  const homeSubView = useAppStore((s) => s.homeSubView);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const hasThread = useAppStore((s) => Boolean(s.activeThreadTs));
  const hasSplit = useSplitViewStore((s) => Boolean(s.splitChannelId));
  const { conversationRowRef, auxiliaryMaxWidth, showSplit } = useShellWidthBudget(hasThread);

  useAppLifecycle();
  useGlobalShortcuts();

  if (!bootstrapped) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--sl-canvas-bg)] text-xs text-[var(--sl-text-muted)]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Starting SlackLite...
      </div>
    );
  }

  const renderMainWorkspaceView = () => {
    if (searchOpen) return <SearchResultsView />;
    if (railView === "dms") return <DmsView />;
    if (railView === "activity") return <ActivityView />;
    if (railView === "files") return <FilesView />;
    if (homeSubView === "unreads") return <UnreadsView />;
    if (homeSubView === "threads") return <ThreadsOverview />;
    if (homeSubView === "drafts") return <DraftsView />;
    if (homeSubView === "saved") return <SavedView />;
    if (homeSubView === "directories") return <DirectoriesView />;
    return <MessagePane />;
  };

  const sectionFallback = (
    <div className="flex min-w-0 flex-1 items-center justify-center text-xs text-[var(--sl-text-muted)]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Loading...
    </div>
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)]">
      <A11yLiveRegion />
      <TopNavBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceRail />

        {activePanel === "import" ? (
          <Suspense fallback={sectionFallback}>
            <SessionImportView />
          </Suspense>
        ) : activePanel === "settings" ? (
          <Suspense fallback={sectionFallback}>
            <SettingsView />
          </Suspense>
        ) : activePanel === "monitor" ? (
          <Suspense fallback={sectionFallback}>
            <ResourceMonitorView />
          </Suspense>
        ) : (
          <div className="flex min-w-0 flex-1">
            <Activity mode={sidebarCollapsed ? "hidden" : "visible"}>
              <div
                className="min-w-0 shrink-0 [&>aside]:max-w-full"
                style={{
                  maxWidth: hasThread || hasSplit ? sidebarMaxWidthWithAuxiliary : undefined,
                }}
              >
                <ChannelSidebar />
              </div>
            </Activity>
            <div ref={conversationRowRef} className="flex min-w-0 flex-1">
              <div className="flex min-w-0 flex-1 overflow-hidden">
                <Suspense fallback={sectionFallback}>{renderMainWorkspaceView()}</Suspense>
              </div>
              <div
                className="flex min-w-0 shrink-0 [&>aside]:min-w-0 [&>aside]:shrink"
                style={{ maxWidth: auxiliaryMaxWidth }}
              >
                <Activity mode={showSplit ? "visible" : "hidden"}>
                  <SplitChannelPane />
                </Activity>
                <ThreadPanel />
              </div>
            </div>
          </div>
        )}
      </div>

      <BrowseChannelsModal />
      <NewDmModal />
      <UserProfileHost />
      <NotificationToastHost />
      <AppModalHost />
    </div>
  );
}
