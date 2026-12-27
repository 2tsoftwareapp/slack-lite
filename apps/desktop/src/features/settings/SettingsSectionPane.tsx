import { type ComponentType, useLayoutEffect, useRef } from "react";
import { A11ySettingsCard } from "@/features/a11y/A11ySettingsCard";
import { AiCatchupSettingsCard } from "@/features/ai-catchup/AiCatchupSettingsCard";
import { useAppStore } from "@/stores/useAppStore";
import { ComposerSettingsCard } from "./ComposerSettingsCard";
import { ConnectedWorkspacesCard } from "./ConnectedWorkspacesCard";
import { CustomEmojiSettingsCard } from "./CustomEmojiSettingsCard";
import { DisplayControlsCard } from "./DisplayControlsCard";
import { LanguageSettingsCard } from "./LanguageSettingsCard";
import { MessageDisplayCard } from "./MessageDisplayCard";
import { NotificationSettingsCard } from "./NotificationSettingsCard";
import { QuickReactionsSettingsCard } from "./QuickReactionsSettingsCard";
import { RuntimeFootprintCard } from "./RuntimeFootprintCard";
import { SkinToneSettingsCard } from "./SkinToneSettingsCard";
import { StorageControlsCard } from "./StorageControlsCard";
import type { SettingsSection, SettingsSectionId } from "./settingsSections";
import { ThemePicker } from "./ThemePicker";
import { TraySettingsCard } from "./TraySettingsCard";
import { UpdatesAndDeepLinkCard } from "./UpdatesAndDeepLinkCard";

function AppearanceThemePicker() {
  const themeId = useAppStore((state) => state.themeId);
  const setThemeId = useAppStore((state) => state.setThemeId);
  return <ThemePicker activeThemeId={themeId} onSelect={setThemeId} />;
}

const cardsBySection = {
  appearance: [
    AppearanceThemePicker,
    DisplayControlsCard,
    MessageDisplayCard,
    LanguageSettingsCard,
    A11ySettingsCard,
  ],
  notifications: [NotificationSettingsCard, TraySettingsCard],
  messages: [
    ComposerSettingsCard,
    QuickReactionsSettingsCard,
    SkinToneSettingsCard,
    CustomEmojiSettingsCard,
  ],
  ai: [AiCatchupSettingsCard],
  workspaces: [ConnectedWorkspacesCard],
  system: [StorageControlsCard, RuntimeFootprintCard, UpdatesAndDeepLinkCard],
} satisfies Record<SettingsSectionId, ComponentType[]>;

export function SettingsSectionPane({
  section,
  visited,
}: {
  section: SettingsSection;
  visited: boolean;
}) {
  const paneRef = useRef<HTMLElement>(null);
  const scrollTop = useRef(0);

  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (pane) pane.scrollTop = scrollTop.current;
  }, []);

  return (
    <section
      ref={paneRef}
      id={`settings-panel-${section.id}`}
      role="tabpanel"
      aria-labelledby={`settings-tab-${section.id}`}
      tabIndex={0}
      onScroll={(event) => {
        const pane = event.currentTarget;
        if (pane.clientHeight > 0) scrollTop.current = pane.scrollTop;
      }}
      className="min-h-0 min-w-0 flex-1 overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--sl-link)]"
    >
      {visited && (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:px-8 sm:py-8">
          <header className="mb-2 border-b border-[var(--sl-canvas-border)] pb-5">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--sl-text-primary)]">
              {section.title}
            </h2>
            <p className="mt-1 text-sm text-[var(--sl-text-muted)]">{section.description}</p>
          </header>
          {cardsBySection[section.id].map((Card, index) => (
            <Card key={index} />
          ))}
        </div>
      )}
    </section>
  );
}
