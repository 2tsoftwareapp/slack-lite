import type { LocalDropFile } from "@slacklite/shared-types";
import type {
  ExportArchiveFormat,
  ExportArchiveResult,
  FileDetailsInfo,
  UploadedFileResult,
  WorkspaceFileItem,
} from "@/types";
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

  uploadFileBytes: (
    workspaceId: string,
    channelId: string,
    fileName: string,
    bytes: number[],
    comment?: string,
    threadTs?: string,
  ) =>
    invokeRust<UploadedFileResult>("upload_file_bytes", {
      workspaceId,
      channelId,
      fileName,
      bytes,
      comment: comment ?? null,
      threadTs: threadTs ?? null,
    }),

  listChannelFiles: (workspaceId: string, channelId: string, limit = 200) =>
    invokeRust<WorkspaceFileItem[]>("list_channel_files", { workspaceId, channelId, limit }),

  readLocalFileForUpload: (path: string) =>
    invokeRust<LocalDropFile>("read_local_file_for_upload", { path }, { silent: true }),
};
