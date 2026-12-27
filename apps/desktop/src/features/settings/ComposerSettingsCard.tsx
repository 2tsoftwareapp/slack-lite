import { CornerDownLeft } from "lucide-react";
import { formatShortcut, KEYS } from "@/lib/keyboard";
import type { ComposerEnterBehavior } from "@/stores/slices/types";
import { useAppStore } from "@/stores/useAppStore";

/** Slack-style Settings card for choosing whether Enter sends or inserts a new line. */
export function ComposerSettingsCard() {
  const enterBehavior = useAppStore((s) => s.composerEnterBehavior);
  const setEnterBehavior = useAppStore((s) => s.setComposerEnterBehavior);
  const modEnter = formatShortcut({ key: KEYS.ENTER, mod: true });

  const options: Array<{
    value: ComposerEnterBehavior;
    title: string;
    description: string;
  }> = [
    {
      value: "send",
      title: "Send the message",
      description: "Press Enter to send · Shift+Enter adds a new line",
    },
    {
      value: "newline",
      title: "Start a new line",
      description: `Press Enter for a new line · ${modEnter} sends the message`,
    },
  ];

  return (
    <section
      data-composer-enter-settings="true"
      className="rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-5"
    >
      <div className="mb-3 flex items-center gap-2">
        <CornerDownLeft className="h-4 w-4 text-[var(--sl-link)]" />
        <div>
          <h2 className="text-sm font-semibold text-[var(--sl-text-primary)]">
            When writing a message, press Enter to…
          </h2>
          <p className="text-xs text-[var(--sl-text-muted)]">
            Applies to the main channel composer and thread replies
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((opt) => {
          const active = enterBehavior === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              data-enter-behavior={opt.value}
              onClick={() => setEnterBehavior(opt.value)}
              className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                active
                  ? "border-[var(--sl-link)] bg-[var(--sl-link)]/10 text-[var(--sl-text-primary)]"
                  : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
              }`}
            >
              <span className="text-xs font-semibold text-[var(--sl-text-primary)]">
                {opt.title}
              </span>
              <span className="mt-0.5 text-[11px] text-[var(--sl-text-muted)]">
                {opt.description}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
