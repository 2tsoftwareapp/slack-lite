import { ChevronDown, ChevronRight, ExternalLink, Globe, X } from "lucide-react";
import { useState } from "react";
import { openExternalUrl } from "@/lib/externalLink";
import type { MessageAttachment } from "@/types";
import { dismissUnfurlKey, formatHostDomain, isUnfurlDismissed } from "./linkUnfurl";
import { SlackMessageText } from "./SlackMessageText";

interface LinkUnfurlCardProps {
  dismissKey: string;
  attachment: MessageAttachment;
  highlightTokens?: string[];
}

/** Rich collapsible & dismissible Slack link unfurl card. */
export function LinkUnfurlCard({
  dismissKey,
  attachment: att,
  highlightTokens,
}: LinkUnfurlCardProps) {
  const [dismissed, setDismissed] = useState(() => isUnfurlDismissed(dismissKey));
  const [collapsed, setCollapsed] = useState(false);

  if (dismissed) return null;

  const domain = formatHostDomain(att.titleLink);
  const headerLabel = att.serviceName || att.authorName || domain || "Link preview";
  const body = att.text || att.fallback || "";
  const canCollapse = Boolean(body || att.imageUrl);

  const handleDismiss = () => {
    dismissUnfurlKey(dismissKey);
    setDismissed(true);
  };

  return (
    <div
      data-unfurl-card={dismissKey}
      className="group/unfurl relative flex max-w-xl overflow-hidden rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)]/75 text-xs"
    >
      <div className="w-1 shrink-0 bg-[var(--sl-link)]/75" />

      <div className="min-w-0 flex-1 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
            <Globe className="h-3 w-3 shrink-0 text-[var(--sl-link)]" />
            <span className="truncate">{headerLabel}</span>
            {domain && att.serviceName && domain !== att.serviceName.toLowerCase() && (
              <span className="truncate font-normal opacity-75">· {domain}</span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {canCollapse && (
              <button
                type="button"
                data-unfurl-collapse="true"
                title={collapsed ? "Expand preview" : "Collapse preview"}
                onClick={() => setCollapsed((v) => !v)}
                className="rounded p-0.5 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
              >
                {collapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              data-unfurl-dismiss="true"
              title="Dismiss preview"
              onClick={handleDismiss}
              className="rounded p-0.5 text-[var(--sl-text-muted)] opacity-60 transition-opacity hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)] group-hover/unfurl:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {att.title &&
          (att.titleLink ? (
            <a
              href={att.titleLink}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => {
                e.preventDefault();
                void openExternalUrl(att.titleLink!);
              }}
              className="mt-1 inline-flex max-w-full items-center gap-1 text-[13px] font-bold text-[var(--sl-link)] hover:underline"
            >
              <span className="truncate">{att.title}</span>
              <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
            </a>
          ) : (
            <p className="mt-1 text-[13px] font-bold text-[var(--sl-text-primary)]">{att.title}</p>
          ))}

        {!collapsed && body && (
          <div data-unfurl-body="true" className="mt-1 text-[var(--sl-text-secondary)]">
            <SlackMessageText text={body} highlightTokens={highlightTokens} />
          </div>
        )}
      </div>

      {!collapsed && att.imageUrl && (
        <img
          src={att.imageUrl}
          alt={att.title || "Link preview"}
          loading="lazy"
          className="w-36 shrink-0 border-l border-[var(--sl-canvas-border)] object-cover"
        />
      )}
    </div>
  );
}
