import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { queryKeys } from "@/lib/queryClient";
import { tauriApi } from "@/services/tauri";
import type { UserProfileDetails } from "@/types";
import {
  ACCEPTED_AVATAR_TYPES,
  buildTimezoneOptions,
  editProfileSchema,
  MAX_AVATAR_BYTES,
} from "./editProfileSchema";

interface EditProfileFormOptions {
  workspaceId: string;
  userId: string;
  profile: UserProfileDetails | undefined;
  fallbackName?: string;
  onClose: () => void;
}

export function useEditProfileForm({
  workspaceId,
  userId,
  profile,
  fallbackName,
  onClose,
}: EditProfileFormOptions) {
  const qc = useQueryClient();
  const [avatar, setAvatar] = useState<{
    file: File | null;
    previewUrl: string | null;
    error: string | null;
    tzOpen: boolean;
  }>({
    file: null,
    previewUrl: null,
    error: null,
    tzOpen: false,
  });

  useEffect(() => {
    return () => {
      if (avatar.previewUrl) URL.revokeObjectURL(avatar.previewUrl);
    };
  }, [avatar.previewUrl]);

  const tzOptions = useMemo(() => buildTimezoneOptions(profile?.tz), [profile?.tz]);

  const saveMutation = useMutation({
    mutationFn: async (vals: {
      displayName: string;
      title: string;
      pronouns: string;
      tz: string;
    }) => {
      await tauriApi.updateUserProfile(workspaceId, vals);
      if (avatar.file) {
        const bytes = Array.from(new Uint8Array(await avatar.file.arrayBuffer()));
        await tauriApi.uploadUserAvatar(
          workspaceId,
          avatar.file.name,
          avatar.file.type || "image/png",
          bytes,
        );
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
      setAvatar((p) => ({
        ...p,
        file: null,
        previewUrl: null,
        error: "Choose a PNG, JPG, GIF, or WebP image.",
      }));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatar((p) => ({
        ...p,
        file: null,
        previewUrl: null,
        error: "Avatar image must be smaller than 5 MB.",
      }));
      return;
    }
    setAvatar((p) => ({ ...p, file, previewUrl: URL.createObjectURL(file), error: null }));
  };

  const previewSrc = avatar.previewUrl ?? profile?.avatarUrl ?? null;

  return {
    form,
    saveMutation,
    tzOptions,
    previewSrc,
    avatarError: avatar.error,
    tzOpen: avatar.tzOpen,
    handleAvatarPick,
    setTimezoneOpen: (tzOpen: boolean) => setAvatar((p) => ({ ...p, tzOpen })),
  };
}
