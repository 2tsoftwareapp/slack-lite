import type { ExportArchiveFormat, ExportArchiveResult, FileDetailsInfo } from "@/types";
import { invokeRust } from "./invoke";

export const fileActionsApi = {
  getFileDetails: (workspaceId: string, fileId: string) =>
    invokeRust<FileDetailsInfo>("get_file_details", { workspaceId, fileId }),

  shareFileToChannel: (
    workspaceId: string,
    fileId: string,
    channelId: string,
    comment?: string | null,
    permalink?: string | null,
  ) =>
    invokeRust<void>("share_file_to_channel", {
      workspaceId,
      fileId,
      channelId,
      comment: comment ?? null,
      permalink: permalink ?? null,
    }),

  renameFile: (workspaceId: string, fileId: string, title: string) =>
    invokeRust<string>("rename_file", { workspaceId, fileId, title }),

  deleteFile: (workspaceId: string, fileId: string) =>
    invokeRust<void>("delete_file", { workspaceId, fileId }),

  exportChannelArchive: (params: {
    workspaceId: string;
    channelId: string;
    channelName: string;
    format: ExportArchiveFormat;
    includeThreads: boolean;
    afterSec: number | null;
    beforeSec: number | null;
  }) => invokeRust<ExportArchiveResult>("export_channel_archive", params),
};
