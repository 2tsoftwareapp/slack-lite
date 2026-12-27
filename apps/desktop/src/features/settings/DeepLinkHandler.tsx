import { useForm } from "@tanstack/react-form";
import { Link2 } from "lucide-react";
import { useState } from "react";
import { deepLinkFormSchema, navigateToDeepLink, parseSlackDeepLink } from "@/lib/deepLink";
import { useAppStore } from "@/stores/useAppStore";

export function DeepLinkHandler() {
  const [deepLinkMsg, setDeepLinkMsg] = useState<string | null>(null);

  const form = useForm({
    defaultValues: { url: "" },
    validators: { onSubmit: deepLinkFormSchema },
    onSubmit: async ({ value }) => {
      setDeepLinkMsg(null);
      const target = parseSlackDeepLink(value.url);
      if (!target) return;
      const s = useAppStore.getState();
      const ok = await navigateToDeepLink(target, {
        activeWorkspaceId: s.activeWorkspaceId,
        setActivePanel: s.setActivePanel,
        setRailView: s.setRailView,
        setHomeSubView: s.setHomeSubView,
        setSearchOpen: s.setSearchOpen,
        selectWorkspace: s.selectWorkspace,
        selectChannel: s.selectChannel,
        openSearchHit: s.openSearchHit,
      });
      if (ok) form.reset();
      else setDeepLinkMsg("No matching workspace or channel found for that link.");
    },
  });

  return (
    <div className="border-t border-[var(--sl-canvas-border)] pt-4">
      <div className="mb-2 flex items-center gap-2">
        <Link2 className="h-3.5 w-3.5 text-[var(--sl-link)]" />
        <div>
          <h3 className="text-xs font-semibold text-[var(--sl-text-primary)]">
            Deep link handler (<code className="font-mono">slack://</code>)
          </h3>
          <p className="text-[11px] text-[var(--sl-text-muted)]">
            Registered for <code className="font-mono">slack://</code> &amp;{" "}
            <code className="font-mono">slacklite://</code> URLs — or paste any Slack link to jump
            directly.
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
        className="flex items-start gap-2"
      >
        <form.Field name="url">
          {(field) => (
            <div className="min-w-0 flex-1">
              <input
                data-deeplink-input="true"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="slack://channel?team=T123&id=C456 or https://team.slack.com/archives/…"
                className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
              />
              {field.state.meta.errors[0] && (
                <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">
                  {typeof field.state.meta.errors[0] === "string"
                    ? field.state.meta.errors[0]
                    : (field.state.meta.errors[0] as { message?: string }).message}
                </p>
              )}
            </div>
          )}
        </form.Field>
        <button
          type="submit"
          data-deeplink-open-btn="true"
          className="shrink-0 rounded-md bg-[var(--sl-accent)] px-3 py-1.5 text-xs font-medium text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)]"
        >
          Open link
        </button>
      </form>
      {deepLinkMsg && (
        <p className="mt-1.5 text-[11px] text-[var(--sl-danger-text)]">{deepLinkMsg}</p>
      )}
    </div>
  );
}
