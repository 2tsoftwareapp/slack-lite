import { Loader2 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { TopNavBar } from "@/features/layout/TopNavBar";
import { WorkspaceRail } from "@/features/workspace/WorkspaceRail";
import { ChannelSidebar } from "@/features/channels/ChannelSidebar";
import { MessagePane } from "@/features/messages/MessagePane";
import { ThreadPanel } from "@/features/threads/ThreadPanel";
import { SearchResultsView } from "@/features/search/SearchResultsView";
import { SessionImportView } from "@/features/session-import/SessionImportView";
import { SettingsView } from "@/features/settings/SettingsView";
import { ResourceMonitorView } from "@/features/monitor/ResourceMonitorView";
import { UnreadsView } from "@/features/sidebar-views/UnreadsView";
import { ThreadsOverview } from "@/features/sidebar-views/ThreadsOverview";
import { DraftsView } from "@/features/sidebar-views/DraftsView";
import { ActivityView, DmsView } from "@/features/sidebar-views/DmsAndActivityView";
import { FilesView } from "@/features/sidebar-views/FilesView";
import { SavedView } from "@/features/sidebar-views/SavedView";
import { DirectoriesView } from "@/features/sidebar-views/DirectoriesView";
import { BrowseChannelsModal } from "@/features/sidebar-views/BrowseChannelsModal";
import { NewDmModal } from "@/features/sidebar-views/NewDmModal";
import { useAppLifecycle } from "./useAppLifecycle";
import { useGlobalShortcuts } from "./useGlobalShortcuts";

export function App() {
  const bootstrapped = useAppStore((s) => s.bootstrapped);
  const activePanel = useAppStore((s) => s.activePanel);
  const searchOpen = useAppStore((s) => s.searchOpen);
  const railView = useAppStore((s) => s.railView);
  const homeSubView = useAppStore((s) => s.homeSubView);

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

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)]">
      <TopNavBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceRail />

        {activePanel === "import" ? (
          <SessionImportView />
        ) : activePanel === "settings" ? (
          <SettingsView />
        ) : activePanel === "monitor" ? (
          <ResourceMonitorView />
        ) : (
          <>
            <ChannelSidebar />
            {renderMainWorkspaceView()}
            <ThreadPanel />
          </>
        )}
      </div>

      <BrowseChannelsModal />
      <NewDmModal />
    </div>
  );
}
