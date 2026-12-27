import { Hash, Lock } from "lucide-react";

interface ThreadBroadcastCheckboxProps {
  checked: boolean;
  channelName: string;
  isPrivate?: boolean;
  isDm?: boolean;
  onChange: (checked: boolean) => void;
}

/** Shared Slack-style "Also send to #channel" checkbox placed inside thread composers. */
export function ThreadBroadcastCheckbox({
  checked,
  channelName,
  isPrivate = false,
  isDm = false,
  onChange,
}: ThreadBroadcastCheckboxProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 px-3 pb-1 pt-0.5 text-xs text-[var(--sl-text-secondary)] select-none">
      <input
        type="checkbox"
        data-thread-broadcast-checkbox="true"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 rounded border-[var(--sl-canvas-border)] accent-[var(--sl-link)]"
      />
      <span className="inline-flex min-w-0 items-center gap-1 truncate">
        <span>Also send to</span>
        {isDm ? (
          <span>this conversation</span>
        ) : (
          <>
            {isPrivate ? (
              <Lock className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
            ) : (
              <Hash className="h-3 w-3 shrink-0 text-[var(--sl-text-muted)]" />
            )}
            <span className="truncate font-medium text-[var(--sl-text-primary)]">
              {channelName}
            </span>
          </>
        )}
      </span>
    </label>
  );
}
