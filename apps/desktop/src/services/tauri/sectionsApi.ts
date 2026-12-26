import type { SidebarSectionInfo } from "@/types";
import { invokeRust } from "./invoke";

/** Custom sidebar section CRUD & drag-and-drop channel placement synced with Slack. */
export const sectionsApi = {
  listSidebarSections: (workspaceId: string) =>
    invokeRust<SidebarSectionInfo[]>("list_sidebar_sections", { workspaceId }, { silent: true }),

  createSidebarSection: (workspaceId: string, name: string) =>
    invokeRust<SidebarSectionInfo>("create_sidebar_section", { workspaceId, name }),

  renameSidebarSection: (
    workspaceId: string,
    sectionId: string,
    oldName: string,
    newName: string,
  ) =>
    invokeRust<SidebarSectionInfo>("rename_sidebar_section", {
      workspaceId,
      sectionId,
      oldName,
      newName,
    }),

  deleteSidebarSection: (workspaceId: string, sectionId: string, sectionName: string) =>
    invokeRust<void>("delete_sidebar_section", { workspaceId, sectionId, sectionName }),

  moveChannelToSection: (
    workspaceId: string,
    channelId: string,
    targetSectionId: string | null,
    targetSectionName: string | null,
  ) =>
    invokeRust<void>("move_channel_to_section", {
      workspaceId,
      channelId,
      targetSectionId,
      targetSectionName,
    }),

  markChannelUnread: (
    workspaceId: string,
    channelId: string,
    messageTs: string,
    previousTs: string | null,
  ) =>
    invokeRust<void>("mark_channel_unread", {
      workspaceId,
      channelId,
      messageTs,
      previousTs,
    }),
};
