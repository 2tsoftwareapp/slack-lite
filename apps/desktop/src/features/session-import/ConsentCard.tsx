import { AlertTriangle, ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import type { CommandError } from "@/types";

interface ConsentCardProps {
  consentGranted: boolean;
  canImport: boolean;
  importing: boolean;
  webviewLoginPending: boolean;
  importError: CommandError | null;
  onConsentChange: (checked: boolean) => void;
  onImport: () => void;
  onWebviewLogin: () => void;
}

export function ConsentCard({
  consentGranted,
  canImport,
  importing,
  webviewLoginPending,
  importError,
  onConsentChange,
  onImport,
  onWebviewLogin,
}: ConsentCardProps) {
  return (
    <section className="rounded-lg border border-[#262C34] bg-[#191D22] p-5">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={consentGranted}
          onChange={(e) => onConsentChange(e.target.checked)}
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
                  onClick={onWebviewLogin}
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
          onClick={onImport}
          disabled={!canImport}
          className="inline-flex items-center gap-2 rounded-md bg-[#2E9E72] px-4 py-2 text-xs font-semibold text-[#0D1411] hover:bg-[#38B584] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {importing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Importing &amp; validating...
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
          onClick={onWebviewLogin}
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
  );
}
