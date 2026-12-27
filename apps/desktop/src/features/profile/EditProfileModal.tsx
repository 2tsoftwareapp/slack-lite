import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2, X } from "lucide-react";
import { initialsFrom } from "@/components/ui";
import { useKeyListener } from "@/hooks/useKeyListener";
import { KEYS } from "@/lib/keyboard";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { UserProfileDetails } from "@/types";
import {
  ACCEPTED_AVATAR_TYPES,
  buildTimezoneOptions,
  editProfileSchema,
  MAX_AVATAR_BYTES,
} from "./editProfileSchema";
import { TimezoneDropdown } from "./TimezoneDropdown";

interface EditProfileModalProps {
  workspaceId: string;
  userId: string;
  profile: UserProfileDetails | undefined;
  fallbackName?: string;
  onClose: () => void;
}

/** Slack-style "Edit your profile" modal: display name, title, pronouns, timezone, and avatar upload. */
export function EditProfileModal({
  workspaceId,
  userId,
  profile,
  fallbackName,
  onClose,
}: EditProfileModalProps) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatar, setAvatar] = useState<{ file: File | null; previewUrl: string | null; error: string | null; tzOpen: boolean }>({
    file: null,
    previewUrl: null,
    error: null,
    tzOpen: false,
  });

  useKeyListener({ key: KEYS.ESCAPE, allowInInput: true, enabled: !avatar.tzOpen, handler: onClose });

  useEffect(() => {
    return () => {
      if (avatar.previewUrl) URL.revokeObjectURL(avatar.previewUrl);
    };
  }, [avatar.previewUrl]);

  const tzOptions = useMemo(() => buildTimezoneOptions(profile?.tz), [profile?.tz]);

  const saveMutation = useMutation({
    mutationFn: async (vals: { displayName: string; title: string; pronouns: string; tz: string }) => {
      await tauriApi.updateUserProfile(workspaceId, vals);
      if (avatar.file) {
        const bytes = Array.from(new Uint8Array(await avatar.file.arrayBuffer()));
        await tauriApi.uploadUserAvatar(workspaceId, avatar.file.name, avatar.file.type || "image/png", bytes);
      }
      return vals;
    },
    onSuccess: (vals) => {
      qc.setQueryData<UserProfileDetails>(queryKeys.userProfile(workspaceId, userId), (prev) =>
        prev
          ? {
              ...prev,
              displayName: vals.displayName,
              title: vals.title || null,
              pronouns: vals.pronouns || null,
              tz: vals.tz || prev.tz,
            }
          : prev,
      );
      void qc.invalidateQueries({ queryKey: queryKeys.userProfile(workspaceId, userId) });
      onClose();
    },
  });

  const form = useForm({
    defaultValues: {
      displayName: profile?.displayName || profile?.realName || fallbackName || "",
      title: profile?.title ?? "",
      pronouns: profile?.pronouns ?? "",
      tz: profile?.tz ?? tzOptions[0]?.id ?? "UTC",
    },
    validators: { onSubmit: editProfileSchema },
    onSubmit: async ({ value }) => {
      await saveMutation.mutateAsync({
        displayName: value.displayName.trim(),
        title: value.title.trim(),
        pronouns: value.pronouns.trim(),
        tz: value.tz,
      });
    },
  });

  const handleAvatarPick = (file: File | null) => {
    if (avatar.previewUrl) URL.revokeObjectURL(avatar.previewUrl);
    if (!file) {
      setAvatar((p) => ({ ...p, file: null, previewUrl: null, error: null }));
      return;
    }
    if (!ACCEPTED_AVATAR_TYPES.includes(file.type as (typeof ACCEPTED_AVATAR_TYPES)[number])) {
      setAvatar((p) => ({ ...p, file: null, previewUrl: null, error: "Choose a PNG, JPG, GIF, or WebP image." }));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatar((p) => ({ ...p, file: null, previewUrl: null, error: "Avatar image must be smaller than 5 MB." }));
      return;
    }
    setAvatar((p) => ({ ...p, file, previewUrl: URL.createObjectURL(file), error: null }));
  };

  const previewSrc = avatar.previewUrl ?? profile?.avatarUrl ?? null;

  const modal = (
    <div
      data-edit-profile-modal="true"
      className="fixed inset-0 z-[125] flex items-center justify-center bg-black/60 p-4"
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
          <h2 className="text-sm font-bold text-[var(--sl-text-primary)]">Edit your profile</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5">
          <div className="flex items-center gap-3.5">
            {previewSrc ? (
              <img src={previewSrc} alt="Avatar preview" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--sl-badge-bg)] text-lg font-bold text-[var(--sl-text-primary)]">
                {initialsFrom(form.state.values.displayName || "U")}
              </div>
            )}
            <div className="space-y-1">
              <input
                ref={fileInputRef}
                data-edit-profile-avatar-input="true"
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={(e) => handleAvatarPick(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 font-medium text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
              >
                <Camera className="h-3.5 w-3.5" />
                Upload photo
              </button>
              <p className="text-[11px] text-[var(--sl-text-muted)]">PNG, JPG, GIF, or WebP (max 5 MB)</p>
              {avatar.error && <p className="text-[11px] text-[var(--sl-danger-text)]">{avatar.error}</p>}
            </div>
          </div>

          <form.Field name="displayName">
            {(field) => (
              <div>
                <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">Display name</label>
                <input
                  data-edit-profile-name="true"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
                />
                {field.state.meta.errors[0] && (
                  <p className="mt-1 text-[11px] text-[var(--sl-danger-text)]">{field.state.meta.errors[0].message}</p>
                )}
              </div>
            )}
          </form.Field>

          <form.Field name="title">
            {(field) => (
              <div>
                <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">Title</label>
                <input
                  data-edit-profile-title="true"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="What I do"
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
                />
              </div>
            )}
          </form.Field>

          <form.Field name="pronouns">
            {(field) => (
              <div>
                <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">Pronouns</label>
                <input
                  data-edit-profile-pronouns="true"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="e.g. she/her, he/him, they/them"
                  className="w-full rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--sl-text-primary)] placeholder:text-[var(--sl-text-muted)] focus:border-[var(--sl-link)] focus:outline-none"
                />
              </div>
            )}
          </form.Field>

          <form.Field name="tz">
            {(field) => (
              <div>
                <label className="mb-1 block font-semibold text-[var(--sl-text-primary)]">Time zone</label>
                <TimezoneDropdown options={tzOptions} value={field.state.value} onChange={(tz) => field.handleChange(tz)} onOpenChange={(tzOpen) => setAvatar((p) => ({ ...p, tzOpen }))} />
              </div>
            )}
          </form.Field>

          {saveMutation.error instanceof Error && (
            <p className="text-[11px] text-[var(--sl-danger-text)]">{saveMutation.error.message}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--sl-canvas-border)] px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--sl-canvas-border)] px-3 py-1.5 text-[var(--sl-text-secondary)] hover:bg-[var(--sl-canvas-hover)]">
            Cancel
          </button>
          <button
            type="submit"
            data-edit-profile-save="true"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--sl-accent)] px-4 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save changes
          </button>
        </div>
      </form>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
