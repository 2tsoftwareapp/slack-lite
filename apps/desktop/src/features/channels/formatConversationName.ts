import type { Conversation } from "@/types";

/**
 * Formats Slack multi-party DM slugs (`mpdm-alice--bob--charlie-1`) into
 * readable comma-separated participant names, leaving regular channel/DM names intact.
 */
export function formatConversationName(
  conversation: Pick<Conversation, "name" | "conversationType">,
): string {
  const raw = conversation.name.trim();
  if (conversation.conversationType === "mpim" && raw.startsWith("mpdm-")) {
    const stripped = raw.replace(/^mpdm-/, "").replace(/-\d+$/, "");
    const members = stripped
      .split("--")
      .map((part) => part.trim())
      .filter(Boolean);
    if (members.length > 0) {
      return members.join(", ");
    }
  }
  return raw;
}
