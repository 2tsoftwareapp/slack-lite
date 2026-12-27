import { HardDrive, Lock } from "lucide-react";
import { useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { BrowserSelector } from "./BrowserSelector";
import { ConsentCard } from "./ConsentCard";
import { ProfileSelector } from "./ProfileSelector";

export function SessionImportView() {
  const {
    browsers,
    selectedBrowserId,
    profiles,
    selectedProfileDir,
    loadingBrowsers,
    loadingProfiles,
    importing,
    webviewLoginPending,
    importError,
    workspaces,
    refreshBrowsers,
    selectBrowser,
    selectProfile,
    importSelectedProfile,
    openSlackInBrowser,
    setActivePanel,
  } = useAppStore();

  const [consentGranted, setConsentGranted] = useState(false);

  const canImport =
    Boolean(selectedBrowserId && selectedProfileDir && consentGranted) &&
    !importing &&
    !webviewLoginPending;

  return (
    <div className="flex h-full flex-1 flex-col overflow-y-auto bg-[var(--sl-canvas-bg)] px-8 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sl-badge-text)]">
              <HardDrive className="h-3 w-3 text-[var(--sl-presence-online)]" />
              Local-first · No cloud backend
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--sl-text-primary)]">
              Connect a local Slack session
            </h1>
            <p className="text-sm leading-relaxed text-[var(--sl-text-muted)]">
              Import an existing Slack login from your Chromium browser profile or sign in via an
              isolated local window. Credentials never leave this computer.
            </p>
          </div>
          {workspaces.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePanel("messages")}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Back to workspace
            </button>
          )}
        </div>

        <BrowserSelector
          browsers={browsers}
          selectedBrowserId={selectedBrowserId}
          loading={loadingBrowsers}
          onRefresh={() => void refreshBrowsers()}
          onSelect={(id) => void selectBrowser(id)}
        />

        {selectedBrowserId && (
          <ProfileSelector
            profiles={profiles}
            selectedProfileDir={selectedProfileDir}
            loading={loadingProfiles}
            onSelect={selectProfile}
          />
        )}

        <ConsentCard
          consentGranted={consentGranted}
          canImport={canImport}
          importing={importing}
          webviewLoginPending={webviewLoginPending}
          importError={importError}
          onConsentChange={setConsentGranted}
          onImport={() => void importSelectedProfile(consentGranted)}
          onOpenBrowser={() => void openSlackInBrowser()}
        />

        <div className="flex items-start gap-2.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-4 py-3 text-[11px] leading-relaxed text-[var(--sl-text-muted)]">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sl-text-muted)]" />
          <p>
            Tokens are never logged, never stored in SQLite, and never exposed to the React UI.
            Browser-session import is intended for local personal/internal evaluation; public
            distribution requires Slack&apos;s written approval.
          </p>
        </div>
      </div>
    </div>
  );
}
