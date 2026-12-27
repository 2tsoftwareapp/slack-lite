import type { UserProfileDetails } from "@/types";
import { invokeRust } from "./invoke";

export const userProfileApi = {
  getUserProfile: (workspaceId: string, userId: string) =>
    invokeRust<UserProfileDetails>("get_user_profile", { workspaceId, userId }),

  updateUserProfile: (
    workspaceId: string,
    payload: { displayName: string; title: string; pronouns: string; tz?: string | null },
  ) =>
    invokeRust<void>("update_user_profile", {
      workspaceId,
      displayName: payload.displayName,
      title: payload.title,
      pronouns: payload.pronouns,
      tz: payload.tz ?? null,
    }),

  uploadUserAvatar: (
    workspaceId: string,
    fileName: string,
    mimeType: string,
    bytes: number[],
  ) =>
    invokeRust<void>("upload_user_avatar", {
      workspaceId,
      fileName,
      mimeType,
      bytes,
    }),
};
