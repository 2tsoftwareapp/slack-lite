import { useEffect, useState } from "react";
import { useForm } from "@tanstack/react-form";
import { Plus, Tag, X } from "lucide-react";
import {
  keywordInputSchema,
  loadNotificationKeywords,
  mergeKeywords,
  parseKeywordInput,
  saveNotificationKeywords,
} from "@/lib/notificationKeywords";
import { useAppStore } from "@/stores/useAppStore";

/** Slack-style "My Keywords" notification trigger editor inside Settings -> Notifications. */
export function NotificationKeywordsCard() {
  const workspaceId = useAppStore((s) => s.activeWorkspaceId);
  const [keywords, setKeywords] = useState<string[]>(() => loadNotificationKeywords(workspaceId));

  useEffect(() => {
    setKeywords(loadNotificationKeywords(workspaceId));
  }, [workspaceId]);

  const form = useForm({
    defaultValues: { input: "" },
    validators: { onSubmit: keywordInputSchema },
    onSubmit: ({ value }) => {
      const added = parseKeywordInput(value.input);
      if (added.length === 0) return;
      const saved = saveNotificationKeywords(workspaceId, mergeKeywords(keywords, added));
      setKeywords(saved);
      form.reset();
    },
  });

  const handleRemove = (target: string) => {
    const saved = saveNotificationKeywords(
      workspaceId,
      keywords.filter((k) => k !== target),
    );
    setKeywords(saved);
  };

  return (
    <div
      data-notif-keywords-card="true"
      className="mt-4 border-t border-[var(--sl-canvas-border)] pt-4"
    >
      <div className="mb-2 flex items-center gap-2">
        <Tag className="h-3.5 w-3.5 text-[var(--sl-link)]" />
        <div>
          <h3 className="text-xs font-semibold text-[var(--sl-text-primary)]">My Keywords</h3>
          <p className="text-[11px] text-[var(--sl-text-muted)]">
            Get notified when someone mentions these words or phrases in any unmuted channel
            (case-insensitive, comma-separated).
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
        className="flex items-center gap-2"
      >
        <form.Field name="input">
          {(field) => (
            <input
              data-notif-keywords-input="true"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="e.g. deploy, incident, P0, release"
              className="min-w-0 flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
            />
          )}
        </form.Field>
        <button
          type="submit"
          data-notif-keywords-add="true"
          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-medium text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {keywords.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {keywords.map((kw) => (
            <span
              key={kw}
              data-notif-keyword-chip={kw}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--sl-badge-border)] bg-[var(--sl-badge-bg)] px-2 py-0.5 text-xs text-[var(--sl-text-primary)]"
            >
              <span>{kw}</span>
              <button
                type="button"
                aria-label={`Remove keyword ${kw}`}
                onClick={() => handleRemove(kw)}
                className="rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-[var(--sl-text-muted)]">No custom keywords set.</p>
      )}
    </div>
  );
}
