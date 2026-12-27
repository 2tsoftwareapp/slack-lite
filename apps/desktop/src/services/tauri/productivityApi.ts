import type { ReminderItem, SavedLaterItem } from "@/types";
import { invokeRust } from "./invoke";

export const productivityApi = {
  listSavedLater: (workspaceId: string) =>
    invokeRust<SavedLaterItem[]>("list_saved_later", { workspaceId }, { silent: true }),

  updateSavedLater: (
    workspaceId: string,
    channelId: string,
    ts: string,
    action: "save" | "complete" | "reopen" | "archive" | "delete",
    dateDue?: number | null,
  ) =>
    invokeRust<void>(
      "update_saved_later",
      { workspaceId, channelId, ts, action, dateDue: dateDue ?? null },
      { silent: true },
    ),

  addReminder: (workspaceId: string, text: string, time: string) =>
    invokeRust<string>("add_reminder", { workspaceId, text, time }),

  listReminders: (workspaceId: string) =>
    invokeRust<ReminderItem[]>("list_reminders", { workspaceId }, { silent: true }),

  completeReminder: (workspaceId: string, reminderId: string) =>
    invokeRust<void>("complete_reminder", { workspaceId, reminderId }),

  deleteReminder: (workspaceId: string, reminderId: string) =>
    invokeRust<void>("delete_reminder", { workspaceId, reminderId }),

  snoozeReminder: (workspaceId: string, reminderId: string, text: string, newTime: string) =>
    invokeRust<string>("snooze_reminder", { workspaceId, reminderId, text, newTime }),
};
