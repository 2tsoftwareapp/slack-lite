import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Globe, Loader2, Send, X } from "lucide-react";
import { connectInviteSchema } from "@/lib/formSchemas";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { Conversation, SlackConnectInvite } from "@/types";

interface ChannelConnectSectionProps {
  channel: Conversation;
}

type InviteAction =
  | { kind: "send"; email: string; externalLimited: boolean }
  | { kind: "accept" | "decline"; invite: SlackConnectInvite };

/** Slack Connect external org banner, email invite form, and pending invite accept/decline. */
export function ChannelConnectSection({ channel }: ChannelConnectSectionProps) {
  return (
    <ChannelConnectForm key={JSON.stringify([channel.workspaceId, channel.id])} channel={channel} />
  );
}

function ChannelConnectForm({ channel }: ChannelConnectSectionProps) {
  const queryClient = useQueryClient();
  const { workspaceId, id: channelId } = channel;
  const isChannel =
    channel.conversationType === "public_channel" || channel.conversationType === "private_channel";

  const invitesQuery = useQuery({
    queryKey: queryKeys.connectInvites(workspaceId),
    queryFn: () => tauriApi.listConnectInvites(workspaceId),
    enabled: isChannel,
  });
  const invites = invitesQuery.data ?? [];

  const mutation = useMutation({
    mutationFn: async (action: InviteAction) => {
      if (action.kind === "send") {
        await tauriApi.inviteExternalToChannel(
          workspaceId,
          channelId,
          action.email,
          action.externalLimited,
        );
        return `Invite sent to ${action.email}`;
      }
      const { id, channelName } = action.invite;
      if (action.kind === "accept") {
        await tauriApi.acceptConnectInvite(workspaceId, id, channelName, false);
        return `Accepted #${channelName}`;
      }
      await tauriApi.declineConnectInvite(workspaceId, id);
      return `Declined #${channelName}`;
    },
    onSuccess: (_, action) => {
      const key = queryKeys.connectInvites(workspaceId);
      if (action.kind !== "send") {
        queryClient.setQueryData<SlackConnectInvite[]>(key, (cached) =>
          cached?.filter((invite) => invite.id !== action.invite.id),
        );
      }
      return queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const form = useForm({
    defaultValues: { email: "", externalLimited: true },
    validators: { onSubmit: connectInviteSchema },
    onSubmit: async ({ value }) => {
      try {
        await mutation.mutateAsync({ ...value, kind: "send", email: value.email.trim() });
        form.reset();
      } catch {
        // The mutation error is rendered below the form.
      }
    },
  });

  if (!isChannel) return null;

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
                      disabled={isSubmitting || mutation.isPending}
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

      {mutation.data && (
        <p className="text-[11px] text-[var(--sl-presence-online)]">{mutation.data}</p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-[11px] text-[var(--sl-danger-text)]">
          {mutation.error.message}
        </p>
      )}
      {invitesQuery.isError && (
        <p role="alert" className="text-[11px] text-[var(--sl-danger-text)]">
          Could not load Slack Connect invites. {invitesQuery.error.message}
        </p>
      )}

      {invites.length > 0 && (
        <div className="space-y-1.5 border-t border-[var(--sl-canvas-border)] pt-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--sl-text-muted)]">
            Pending invites ({invites.length})
          </p>
          {invites.map((inv) => (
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
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ kind: "accept", invite: inv })}
                    className="rounded bg-[var(--sl-presence-online)]/15 p-1 text-[var(--sl-presence-online)] hover:bg-[var(--sl-presence-online)]/25 disabled:opacity-50"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Decline invite"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ kind: "decline", invite: inv })}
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
