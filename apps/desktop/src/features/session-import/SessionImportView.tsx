import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Chrome,
  ExternalLink,
  HardDrive,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { cn } from "@/components/ui";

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
        {/* Header */}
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

        {/* Step 1: Browser detection */}
        <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-[#ECEEF0]">1. Select installed browser</h2>
              <p className="text-xs text-[#8A939E]">
                Chromium browsers supported in Milestone 1 (Chrome, Edge, Brave, Chromium)
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshBrowsers()}
              disabled={loadingBrowsers}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2B313A] bg-[#14171A] px-2.5 py-1.5 text-xs text-[#CFD5DD] hover:bg-[#22272F] disabled:opacity-50"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingBrowsers && "animate-spin")} />
              Rescan
            </button>
          </div>

          {loadingBrowsers ? (
            <div className="flex items-center gap-2 py-4 text-xs text-[#8A939E]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Scanning Chromium browser installations...
            </div>
          ) : browsers.length === 0 ? (
            <div className="rounded-md border border-[#2A3039] bg-[#14171A] p-4 text-xs text-[#9BA3AE]">
              No supported Chromium browser profiles were detected automatically. Use the built-in
              Slack sign-in window below to connect directly.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {browsers.map((browser) => {
                const selected = browser.id === selectedBrowserId;
                return (
                  <button
                    key={browser.id}
                    type="button"
                    onClick={() => void selectBrowser(browser.id)}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-md border px-3 py-2.5 text-left transition-colors",
                      selected
                        ? "border-[#34D399]/60 bg-[#1E2B27] text-[#ECEEF0]"
                        : "border-[#2A3039] bg-[#14171A] text-[#B8C0CA] hover:border-[#3A424E]",
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <Chrome className="h-4 w-4 text-[#9BA3AE]" />
                      <span className="text-[11px] text-[#8A939E]">
                        {browser.profileCount} {browser.profileCount === 1 ? "profile" : "profiles"}
                      </span>
                    </div>
                    <span className="text-xs font-medium">{browser.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 2: Profile selection */}
        {selectedBrowserId && (
          <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
            <div className="mb-3">
              <h2 className="text-sm font-medium text-[#ECEEF0]">2. Choose browser profile</h2>
              <p className="text-xs text-[#8A939E]">
                Read-only SQLite cookie count — no decryption occurs until you confirm import
              </p>
            </div>

            {loadingProfiles ? (
              <div className="flex items-center gap-2 py-4 text-xs text-[#8A939E]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Inspecting browser profiles...
              </div>
            ) : profiles.length === 0 ? (
              <p className="text-xs text-[#8A939E]">No profiles found for this browser.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {profiles.map((profile) => {
                  const selected = profile.dir === selectedProfileDir;
                  const hasSlack = (profile.slackCookieCount ?? 0) > 0;
                  return (
                    <button
                      key={profile.dir}
                      type="button"
                      onClick={() => selectProfile(profile.dir)}
                      className={cn(
                        "flex items-center justify-between rounded-md border px-3.5 py-2.5 text-left transition-colors",
                        selected
                          ? "border-[#34D399]/60 bg-[#1E2B27]"
                          : "border-[#2A3039] bg-[#14171A] hover:border-[#3A424E]",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[#ECEEF0]">
                            {profile.displayName}
                          </span>
                          <span className="font-mono text-[11px] text-[#7B8490]">
                            ({profile.dir})
                          </span>
                          {profile.isLastUsed && (
                            <span className="rounded bg-[#262C34] px-1.5 py-0.5 text-[10px] font-medium text-[#B8C0CA]">
                              last used
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-[#7B8490]">
                          {profile.profilePath}
                        </p>
                      </div>

                      <div className="ml-3 shrink-0">
                        {hasSlack ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/30 bg-[#162C24] px-2.5 py-0.5 text-[11px] font-medium text-[#6EE7B7]">
                            <CheckCircle2 className="h-3 w-3" />
                            {profile.slackCookieCount} Slack cookies
                          </span>
                        ) : (
                          <span className="rounded-full border border-[#2C323B] bg-[#1D2127] px-2.5 py-0.5 text-[11px] text-[#8A939E]">
                            {profile.hasCookiesDb ? "No Slack cookies" : "No cookie DB"}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Step 3: Consent & actions */}
        <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={consentGranted}
              onChange={(e) => setConsentGranted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#3A424E] bg-[#111315] accent-[#34D399]"
            />
            <span className="text-xs leading-relaxed text-[#B8C0CA]">
              I authorize SlackLite to read a temporary read-only snapshot of the selected browser
              profile&apos;s Slack cookies, validate the session directly against{" "}
              <code className="font-mono text-[#ECEEF0]">slack.com</code>, and store credentials
              exclusively in my OS Keychain.
            </span>
          </label>

          {importError && (
            <div className="mt-4 rounded-md border border-[#7F3A3A] bg-[#26181A] p-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
                <div className="flex-1 space-y-1.5">
                  <p className="font-medium text-[#FCA5A5]">{importError.message}</p>
                  {importError.hint && <p className="text-[#D6A6A6]">{importError.hint}</p>}
                  {importError.fallbackAvailable && !webviewLoginPending && (
                    <button
                      type="button"
                      onClick={() => void startWebviewLogin()}
                      className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-[#2E9E72] px-3 py-1.5 text-xs font-semibold text-[#0D1411] hover:bg-[#38B584]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Sign in with Slack window instead
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void importSelectedProfile(consentGranted)}
              disabled={!canImport}
              className="inline-flex items-center gap-2 rounded-md bg-[#2E9E72] px-4 py-2 text-xs font-semibold text-[#0D1411] hover:bg-[#38B584] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {importing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Importing & validating...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Import browser session
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void startWebviewLogin()}
              disabled={importing || webviewLoginPending}
              className="inline-flex items-center gap-2 rounded-md border border-[#343B46] bg-[#1E232A] px-4 py-2 text-xs font-medium text-[#ECEEF0] hover:bg-[#272D36] disabled:opacity-50"
            >
              {webviewLoginPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Waiting for Slack sign-in window...
                </>
              ) : (
                <>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Sign in with Slack window (fallback)
                </>
              )}
            </button>
          </div>
        </section>

        {/* Security & policy footer */}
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
