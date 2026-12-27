import { channelExtrasApi } from "./tauri/channelExtrasApi";
import { collaborationApi } from "./tauri/collaborationApi";
import { customEmojiApi } from "./tauri/customEmojiApi";
import { desktopApi } from "./tauri/desktopApi";
import { fileActionsApi } from "./tauri/fileActionsApi";
import { messageDeliveryApi } from "./tauri/messageDeliveryApi";
import { metricsApi } from "./tauri/metricsApi";
import { productivityApi } from "./tauri/productivityApi";
import { realtimeApi } from "./tauri/realtimeApi";
import { sectionsApi } from "./tauri/sectionsApi";
import { sessionApi } from "./tauri/sessionApi";
import { slackApi } from "./tauri/slackApi";
import { userProfileApi } from "./tauri/userProfileApi";
import { workspaceAppsApi } from "./tauri/workspaceAppsApi";

export { normalizeCommandError } from "./tauri/invoke";

/** Unified Tauri IPC facade composed from domain-scoped API modules. */
export const tauriApi = {
  ...sessionApi,
  ...slackApi,
  ...metricsApi,
  ...channelExtrasApi,
  ...realtimeApi,
  ...messageDeliveryApi,
  ...productivityApi,
  ...collaborationApi,
  ...workspaceAppsApi,
  ...desktopApi,
  ...sectionsApi,
  ...customEmojiApi,
  ...fileActionsApi,
  ...userProfileApi,
};
