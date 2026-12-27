import type {
  AiCatchupInputMessage,
  AiCatchupSummary,
  AppViewSurface,
  WorkflowShortcut,
  WorkflowTriggerResult,
} from "@/types";
import { invokeRust } from "./invoke";

export const workspaceAppsApi = {
  invokeBlockAction: (params: {
    workspaceId: string;
    channelId: string;
    messageTs: string;
    blockId: string;
    actionId: string;
    elementType: string;
    value?: string | null;
    values?: string[] | null;
  }) =>
    invokeRust<AppViewSurface | null>("invoke_block_action", {
      ...params,
      value: params.value ?? null,
      values: params.values ?? null,
    }),

  getAppHomeView: (workspaceId: string, botUserId: string) =>
    invokeRust<AppViewSurface | null>("get_app_home_view", { workspaceId, botUserId }),

  submitAppModal: (
    workspaceId: string,
    viewId: string,
    values: Record<string, Record<string, unknown>>,
  ) =>
    invokeRust<AppViewSurface | null>("submit_app_modal", {
      workspaceId,
      viewId,
      values,
    }),

  listChannelWorkflows: (workspaceId: string, channelId: string) =>
    invokeRust<WorkflowShortcut[]>(
      "list_channel_workflows",
      { workspaceId, channelId },
      { silent: true },
    ),

  triggerWorkflowShortcut: (
    workspaceId: string,
    channelId: string,
    workflowId: string,
    triggerUrl?: string | null,
  ) =>
    invokeRust<WorkflowTriggerResult>("trigger_workflow_shortcut", {
      workspaceId,
      channelId,
      workflowId,
      triggerUrl: triggerUrl ?? null,
    }),

  summarizeMessagesAi: (payload: {
    provider: string;
    baseUrl: string;
    model: string;
    apiKey: string | null;
    scopeLabel: string;
    messages: AiCatchupInputMessage[];
  }) => invokeRust<AiCatchupSummary>("summarize_messages_ai", payload),
};
