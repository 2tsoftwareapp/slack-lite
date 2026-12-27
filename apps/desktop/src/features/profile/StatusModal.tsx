import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Smile, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EmojiPickerPopover } from "@/features/messages/EmojiPickerPopover";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { resolveSlackEmoji, useFullEmojiReady } from "@/lib/slackEmoji";
import { tauriApi } from "@/services/tauri";
import {
  computeStatusExpiration,
  MAX_STATUS_TEXT,
  STATUS_EXPIRY_OPTIONS,
  STATUS_SUGGESTIONS,
  type StatusExpiryId,
  statusFormSchema,
  toStatusEmojiCode,
} from "./statusPresets";

interface StatusModalProps {
  workspaceId: string;
  userId: string | null;
  onClose: () => void;
}

/** Slack-style "Set a status" dialog: emoji + text, suggestions, auto-expiry presets, and Clear status. */
export function StatusModal({ workspaceId, userId, onClose }: StatusModalProps) {
  const qc = useQueryClient();
  const [pickerOpen, setPickerOpen] = useState(false);
  const emojiBtnRef = useRef<HTMLButtonElement>(null);
  useFullEmojiReady(true);
  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, handler: onClose });

  const profileQuery = useQuery({
    queryKey: queryKeys.userProfile(workspaceId, userId ?? ""),
    queryFn: () => tauriApi.getUserProfile(workspaceId, userId!),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
  const loadedStatus = profileQuery.data;

  const saveMutation = useMutation({
    mutationFn: (args: { text: string; emoji: string; expiration: number }) =>
      tauriApi.setUserStatus(workspaceId, args.text, args.emoji, args.expiration),
    onSuccess: () => {
      if (userId)
        void qc.invalidateQueries({ queryKey: queryKeys.userProfile(workspaceId, userId) });
      onClose();
    },
  });

  const form = useForm({
    defaultValues: {
      emoji: profileQuery.data?.statusEmoji ?? "",
      text: profileQuery.data?.statusText ?? "",
      expiry: "never" as StatusExpiryId,
      customMinutes: "",
    },
    validators: { onSubmit: statusFormSchema },
    onSubmit: async ({ value }) => {
      await saveMutation.mutateAsync({
        text: value.text.trim(),
        emoji: value.emoji,
        expiration: computeStatusExpiration(value.expiry, Number(value.customMinutes)),
      });
    },
  });

  // Prefill the current status once it loads, without overwriting anything the user already typed.
  useEffect(() => {
    if (!loadedStatus) return;
    if (!form.getFieldValue("text") && !form.getFieldValue("emoji")) {
      form.setFieldValue("emoji", loadedStatus.statusEmoji ?? "");
      form.setFieldValue("text", loadedStatus.statusText ?? "");
    }
  }, [form, loadedStatus]);

  const modal = (
    <div
      data-status-modal="true"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
        className="w-full max-w-md rounded-xl border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] text-xs shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sl-canvas-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Set a status</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <form.Subscribe selector={(s) => s.values.emoji}>
            {(emoji) => (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] p-1.5">
                <div className="relative">
                  <button
                    ref={emojiBtnRef}
                    type="button"
                    data-status-emoji-btn="true"
                    onClick={() => setPickerOpen((v) => !v)}
                    className="flex h-8 w-8 items-center justify-center rounded text-lg hover:bg-[var(--sl-canvas-hover)]"
                  >
                    {emoji ? (
                      (resolveSlackEmoji(emoji) ?? emoji)
                    ) : (
                      <Smile className="h-4 w-4 text-[var(--sl-text-muted)]" />
                    )}
                  </button>
                  {pickerOpen && (
                    <EmojiPickerPopover
                      anchorRef={emojiBtnRef}
                      align="left"
                      position="bottom"
                      onSelect={(name) => {
                        form.setFieldValue("emoji", toStatusEmojiCode(name));
                        setPickerOpen(false);
                      }}
                      onClose={() => setPickerOpen(false)}
                    />
                  )}
                </div>
                <form.Field name="text">
                  {(field) => (
                    <input
                      data-status-text-input="true"
                      autoFocus
                      value={field.state.value}
                      maxLength={MAX_STATUS_TEXT}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="What's your status?"
                      className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:outline-none"
                    />
                  )}
                </form.Field>
              </div>
            )}
          </form.Subscribe>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
              For example
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  type="button"
                  data-status-suggestion={s.text}
                  onClick={() => {
                    form.setFieldValue("emoji", toStatusEmojiCode(s.emoji));
                    form.setFieldValue("text", s.text);
                    form.setFieldValue("expiry", s.expiry);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1 text-[11px] text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] hover:text-[var(--sl-text-primary)]"
                >
                  <span>{resolveSlackEmoji(s.emoji) ?? ""}</span>
                  {s.text}
                </button>
              ))}
            </div>
          </div>

          <form.Field name="expiry">
            {(field) => (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[var(--sl-text-muted)]">
                  Clear after
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_EXPIRY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-status-expiry={opt.id}
                      aria-pressed={field.state.value === opt.id}
                      onClick={() => field.handleChange(opt.id)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        field.state.value === opt.id
                          ? "border-[var(--sl-link)] bg-[var(--sl-canvas-hover)] text-[var(--sl-text-primary)]"
                          : "border-[var(--sl-canvas-border)] text-[var(--sl-text-muted)] hover:text-[var(--sl-text-primary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {field.state.value === "custom" && (
                  <form.Field name="customMinutes">
                    {(cf) => (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          data-status-custom-minutes="true"
                          inputMode="numeric"
                          value={cf.state.value}
                          onChange={(e) => cf.handleChange(e.target.value.replace(/[^0-9]/g, ""))}
                          placeholder="45"
                          className="w-20 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2 py-1 text-center font-mono text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                        />
                        <span className="text-[var(--sl-text-muted)]">minutes from now</span>
                      </div>
                    )}
                  </form.Field>
                )}
              </div>
            )}
          </form.Field>

          {saveMutation.error instanceof Error && (
            <p className="text-[11px] text-[var(--sl-danger-text)]">{saveMutation.error.message}</p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--sl-canvas-border)] px-5 py-3">
          <button
            type="button"
            data-status-clear-btn="true"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate({ text: "", emoji: "", expiration: 0 })}
            className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 font-medium text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)] disabled:opacity-50"
          >
            Clear status
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-status-save-btn="true"
              disabled={saveMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-4 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
