import { useForm } from "@tanstack/react-form";
import { Check, Globe, Loader2, Send, X } from "lucide-react";
import { useEffect, useState } from "react";
import { connectInviteSchema } from "@/lib/formSchemas";
import { tauriApi } from "@/services/tauri";
import type { Conversation, SlackConnectInvite } from "@/types";

interface ChannelConnectSectionProps {
  channel: Conversation;
}

interface ConnectUiState {
  invites: SlackConnectInvite[];
  busyId: string | null;
  status: string | null;
  error: string | null;
}

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message: unknown }).message)
    : fallback;
}

/** Slack Connect external org banner, email invite form, and pending invite accept/decline. */
export function ChannelConnectSection({ channel }: ChannelConnectSectionProps) {
  const [ui, setUi] = useState<ConnectUiState>({
    invites: [],
    busyId: null,
    status: null,
    error: null,
  });

  const isChannel =
    channel.conversationType === "public_channel" || channel.conversationType === "private_channel";

  useEffect(() => {
    if (!isChannel) return;
    let cancelled = false;
    void tauriApi
      .listConnectInvites(channel.workspaceId)
      .then((list) => {
        if (!cancelled) setUi((prev) => ({ ...prev, invites: list }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [channel.workspaceId, channel.id, isChannel]);

  const form = useForm({
    defaultValues: { email: "", externalLimited: true },
    validators: { onSubmit: connectInviteSchema },
    onSubmit: async ({ value }) => {
      setUi((prev) => ({ ...prev, status: null, error: null }));
      try {
        await tauriApi.inviteExternalToChannel(
          channel.workspaceId,
          channel.id,
          value.email.trim(),
          value.externalLimited,
        );
        form.reset();
        setUi((prev) => ({ ...prev, status: `Invite sent to ${value.email.trim()}` }));
      } catch (err) {
        setUi((prev) => ({ ...prev, error: errMsg(err, "Could not send Slack Connect invite") }));
      }
    },
  });

  if (!isChannel) return null;

  const handleDecision = async (invite: SlackConnectInvite, accept: boolean) => {
    if (ui.busyId) return;
    setUi((prev) => ({ ...prev, busyId: invite.id, status: null, error: null }));
    try {
      if (accept) {
        await tauriApi.acceptConnectInvite(
          channel.workspaceId,
          invite.id,
          invite.channelName,
          false,
        );
      } else {
        await tauriApi.declineConnectInvite(channel.workspaceId, invite.id);
      }
      setUi((prev) => ({
        ...prev,
        busyId: null,
        invites: prev.invites.filter((i) => i.id !== invite.id),
        status: accept ? `Accepted #${invite.channelName}` : `Declined #${invite.channelName}`,
      }));
    } catch (err) {
      setUi((prev) => ({
        ...prev,
        busyId: null,
        error: errMsg(err, "Could not update Slack Connect invite"),
      }));
    }
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
          <Globe className="h-3.5 w-3.5 text-[var(--sl-link)]" />
          <span>Slack Connect</span>
        </div>
        {channel.isExtShared && (
          <span className="rounded bg-[var(--sl-link)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sl-link)]">
            External orgs
          </span>
        )}
      </div>

      {channel.isExtShared && (
        <p className="rounded-md bg-[var(--sl-canvas-surface)] px-2.5 py-1.5 text-[11px] text-[var(--sl-text-secondary)]">
          People from external organizations are in this channel.
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
        className="space-y-1.5"
      >
        <form.Field name="email">
          {(field) => (
            <div>
              <div className="flex gap-1.5">
                <input
                  type="email"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="partner@company.com"
                  className="min-w-0 flex-1 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] px-2.5 py-1 text-[11px] text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                <form.Subscribe selector={(s) => s.isSubmitting}>
                  {(isSubmitting) => (
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--sl-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sl-accent-fg)] disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Send className="h-3 w-3" />
                      )}
                      Invite
                    </button>
                  )}
                </form.Subscribe>
              </div>
              {field.state.meta.errors[0] && (
                <p className="mt-0.5 text-[11px] text-[var(--sl-danger-text)]">
                  {field.state.meta.errors[0].message}
                </p>
              )}
            </div>
          )}
        </form.Field>
      </form>

      {ui.status && <p className="text-[11px] text-[var(--sl-presence-online)]">{ui.status}</p>}
      {ui.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{ui.error}</p>}

      {ui.invites.length > 0 && (
        <div className="space-y-1.5 border-t border-[var(--sl-canvas-border)] pt-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
            Pending invites ({ui.invites.length})
          </p>
          {ui.invites.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-2 rounded bg-[var(--sl-canvas-surface)] px-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-[var(--sl-text-primary)]">
                  #{inv.channelName}
                </p>
                <p className="truncate text-[10px] text-[var(--sl-text-muted)]">
                  {inv.invitingTeamName || inv.recipientEmail || inv.direction}
                </p>
              </div>
              {inv.direction === "incoming" && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="Accept invite"
                    disabled={ui.busyId !== null}
                    onClick={() => void handleDecision(inv, true)}
                    className="rounded bg-[var(--sl-presence-online)]/15 p-1 text-[var(--sl-presence-online)] hover:bg-[var(--sl-presence-online)]/25 disabled:opacity-50"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Decline invite"
                    disabled={ui.busyId !== null}
                    onClick={() => void handleDecision(inv, false)}
                    className="rounded bg-[var(--sl-danger-bg)] p-1 text-[var(--sl-danger-text)] disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
