import type { UnlistenFn } from "@tauri-apps/api/event";
import type { RealtimeEvent, RealtimeStatus, UserDndInfo } from "@/types";
import { safeListen } from "./events";
import { invokeRust } from "./invoke";

export const realtimeApi = {
  startRealtime: (workspaceId: string) =>
    invokeRust<void>("start_realtime", { workspaceId }, { silent: true }),

  stopRealtime: () => invokeRust<void>("stop_realtime", undefined, { silent: true }),

  getRealtimeStatus: () =>
    invokeRust<RealtimeStatus>("get_realtime_status", undefined, { silent: true }),

  subscribePresence: (userIds: string[]) =>
    invokeRust<void>("subscribe_presence", { userIds }, { silent: true }),

  getUsersPresence: (workspaceId: string, userIds: string[]) =>
    invokeRust<Record<string, string>>(
      "get_users_presence",
      { workspaceId, userIds },
      { silent: true },
    ),

  setUserPresence: (workspaceId: string, presence: "auto" | "away") =>
    invokeRust<string>("set_user_presence", { workspaceId, presence }),

  getUserDnd: (workspaceId: string, userId: string) =>
    invokeRust<UserDndInfo>("get_user_dnd", { workspaceId, userId }, { silent: true }),

  onRealtimeEvent: (cb: (event: RealtimeEvent) => void): Promise<UnlistenFn> =>
    safeListen<RealtimeEvent>("slack:rtm", cb),
};
