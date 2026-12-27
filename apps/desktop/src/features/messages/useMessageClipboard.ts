import { useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import type { Message } from "@/types";

export function useMessageClipboard(message: Message) {
  const [copied, setCopied] = useState(false);
  const workspaceUrl = useAppStore(
    (s) => s.workspaces.find((w) => w.id === message.workspaceId)?.url ?? null,
  );

  const handleCopy = () => {
    void navigator.clipboard?.writeText(message.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleCopyLink = () => {
    const base = workspaceUrl?.replace(/\/$/, "") || "https://app.slack.com";
    const pTs = message.ts.replace(".", "");
    void navigator.clipboard?.writeText(`${base}/archives/${message.channelId}/p${pTs}`);
  };

  return { copied, onCopy: handleCopy, onCopyLink: handleCopyLink };
}
