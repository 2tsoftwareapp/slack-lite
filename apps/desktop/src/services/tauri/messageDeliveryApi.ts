import type { Message, OutboxItem, ScheduledMessageItem, ScheduledMessageResult } from "@/types";
import { invokeRust } from "./invoke";

export const messageDeliveryApi = {
  scheduleMessage: (
    workspaceId: string,
    channelId: string,
    text: string,
    postAt: number,
    threadTs?: string,
  ) =>
    invokeRust<ScheduledMessageResult>("schedule_message", {
      workspaceId,
      channelId,
      text,
      postAt,
      threadTs: threadTs ?? null,
    }),

  listScheduledMessages: (workspaceId: string) =>
    invokeRust<ScheduledMessageItem[]>("list_scheduled_messages", { workspaceId }),

  deleteScheduledMessage: (workspaceId: string, channelId: string, scheduledMessageId: string) =>
    invokeRust<void>("delete_scheduled_message", {
      workspaceId,
      channelId,
      scheduledMessageId,
    }),

  rescheduleMessage: (
    workspaceId: string,
    channelId: string,
    scheduledMessageId: string,
    text: string,
    postAt: number,
  ) =>
    invokeRust<ScheduledMessageItem>("reschedule_message", {
      workspaceId,
      channelId,
      scheduledMessageId,
      text,
      postAt,
    }),

  sendScheduledNow: (
    workspaceId: string,
    channelId: string,
    scheduledMessageId: string,
    text: string,
  ) =>
    invokeRust<void>("send_scheduled_now", {
      workspaceId,
      channelId,
      scheduledMessageId,
      text,
    }),

  listSentMessages: (workspaceId: string, userId: string, limit = 100) =>
    invokeRust<Message[]>("list_sent_messages", { workspaceId, userId, limit }, { silent: true }),

  listOutbox: (workspaceId: string) =>
    invokeRust<OutboxItem[]>("list_outbox", { workspaceId }, { silent: true }),

  enqueueOutbox: (
    workspaceId: string,
    channelId: string,
    text: string,
    threadTs?: string | null,
    lastError?: string | null,
  ) =>
    invokeRust<OutboxItem>("enqueue_outbox", {
      workspaceId,
      channelId,
      threadTs: threadTs ?? null,
      text,
      lastError: lastError ?? null,
    }),

  removeOutbox: (id: number) => invokeRust<void>("remove_outbox", { id }, { silent: true }),

  markOutboxError: (id: number, message: string) =>
    invokeRust<void>("mark_outbox_error", { id, message }, { silent: true }),
};
