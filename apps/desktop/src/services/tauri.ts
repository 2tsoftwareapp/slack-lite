import { customEmojiApi } from "./tauri/customEmojiApi";
import { extrasApi } from "./tauri/extrasApi";
import { fileActionsApi } from "./tauri/fileActionsApi";
import { sectionsApi } from "./tauri/sectionsApi";
import { sessionApi } from "./tauri/sessionApi";
import { slackApi } from "./tauri/slackApi";
import { userProfileApi } from "./tauri/userProfileApi";

export { normalizeCommandError } from "./tauri/invoke";

/** Unified Tauri IPC facade composed from domain-scoped API modules. */
export const tauriApi = {
  ...sessionApi,
  ...slackApi,
  ...extrasApi,
  ...sectionsApi,
  ...customEmojiApi,
  ...fileActionsApi,
  ...userProfileApi,
};
