import { useState } from "react";
import { HardDrive, Lock } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { BrowserSelector } from "./BrowserSelector";
import { ProfileSelector } from "./ProfileSelector";
import { ConsentCard } from "./ConsentCard";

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
    startWebviewLogin,
    setActivePanel,
  } = useAppStore();

  const [consentGranted, setConsentGranted] = useState(false);

  const canImport =
    Boolean(selectedBrowserId && selectedProfileDir && consentGranted) &&
    !importing &&
    !webviewLoginPending;

  return (
    <div className="flex h-full flex-1 flex-col overflow-y-auto bg-[#14171A] px-8 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2B313A] bg-[#1B2026] px-2.5 py-0.5 text-[11px] font-medium text-[#9BA3AE]">
              <HardDrive className="h-3 w-3 text-[#34D399]" />
              Local-first · No cloud backend
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#ECEEF0]">
              Connect a local Slack session
            </h1>
            <p className="text-sm leading-relaxed text-[#9BA3AE]">
              Import an existing Slack login from your Chromium browser profile or sign in via an
              isolated local window. Credentials stay in your OS Keychain and never leave this
              machine.
            </p>
          </div>
          {workspaces.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePanel("messages")}
              className="rounded-md border border-[#2B313A] bg-[#1B2026] px-3 py-1.5 text-xs font-medium text-[#CFD5DD] hover:bg-[#232931]"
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
          onWebviewLogin={() => void startWebviewLogin()}
        />

        <div className="flex items-start gap-2.5 rounded-md border border-[#232830] bg-[#171A1F] px-4 py-3 text-[11px] leading-relaxed text-[#8A939E]">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A939E]" />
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
