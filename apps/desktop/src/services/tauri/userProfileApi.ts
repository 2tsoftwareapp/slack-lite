import type { UserProfileDetails } from "@/types";
import { invokeRust } from "./invoke";

export const userProfileApi = {
  getUserProfile: (workspaceId: string, userId: string) =>
    invokeRust<UserProfileDetails>("get_user_profile", { workspaceId, userId }),
};
