import { A11ySettingsCard } from "@/features/a11y/A11ySettingsCard";
import { AiCatchupSettingsCard } from "@/features/ai-catchup/AiCatchupSettingsCard";
import { useAppStore } from "@/stores/useAppStore";
import { ComposerSettingsCard } from "./ComposerSettingsCard";
import { ConnectedWorkspacesCard } from "./ConnectedWorkspacesCard";
import { CustomEmojiSettingsCard } from "./CustomEmojiSettingsCard";
import { LanguageSettingsCard } from "./LanguageSettingsCard";
import { NotificationSettingsCard } from "./NotificationSettingsCard";
import { QuickReactionsSettingsCard } from "./QuickReactionsSettingsCard";
import { RuntimeFootprintCard } from "./RuntimeFootprintCard";
import { SkinToneSettingsCard } from "./SkinToneSettingsCard";
import { StorageControlsCard } from "./StorageControlsCard";
import { ThemePicker } from "./ThemePicker";
import { TraySettingsCard } from "./TraySettingsCard";
import { UpdatesAndDeepLinkCard } from "./UpdatesAndDeepLinkCard";

export function SettingsView() {
  const { workspaces, themeId, messageDensity, setThemeId, setMessageDensity, setActivePanel } =
    useAppStore();

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-[var(--sl-canvas-bg)] px-8 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[var(--sl-text-primary)]">
              Preferences &amp; diagnostics
            </h1>
            <p className="text-xs text-[var(--sl-text-muted)]">
              Slack themes, live memory telemetry, local cache stats, and workspace sessions
            </p>
          </div>
          {workspaces.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePanel("messages")}
              className="rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-3 py-1.5 text-xs font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Back to messages
            </button>
          )}
        </div>

        <ThemePicker activeThemeId={themeId} onSelect={setThemeId} />

        <NotificationSettingsCard />

        <TraySettingsCard />

        <UpdatesAndDeepLinkCard />

        <ComposerSettingsCard />

        <QuickReactionsSettingsCard />

        <SkinToneSettingsCard />

        <CustomEmojiSettingsCard />

        <AiCatchupSettingsCard />

        <A11ySettingsCard />

        <LanguageSettingsCard />

        <StorageControlsCard />

        {/* Message display density (Cozy vs Compact IRC-style) */}
        <section className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
                Message display
              </h2>
              <p className="text-xs text-[var(--sl-text-muted)]">
                Choose Cozy (avatars) or Compact (inline timestamps &amp; dense feed)
              </p>
            </div>
            <div className="inline-flex rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-0.5 text-xs">
              {(["cozy", "compact"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMessageDensity(mode)}
                  className={`rounded px-3 py-1 font-medium capitalize transition-colors ${
                    messageDensity === mode
                      ? "bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                      : "text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </section>

        <RuntimeFootprintCard />

        <ConnectedWorkspacesCard />
      </div>
    </div>
  );
}
