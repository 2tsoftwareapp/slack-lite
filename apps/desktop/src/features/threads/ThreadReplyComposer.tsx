import { useState } from "react";
import { MessageComposer } from "@/features/messages/MessageComposer";
import { OutboxQueueBar } from "@/features/messages/OutboxQueueBar";
import { ThreadBroadcastCheckbox } from "./ThreadBroadcastCheckbox";

interface ThreadReplyComposerProps {
  workspaceId: string;
  channelId: string;
  threadTs: string;
  channelName: string;
  isPrivate: boolean;
  isDm: boolean;
  sending: boolean;
  onSend: (text: string, broadcast: boolean) => Promise<boolean>;
  onFileUploaded: () => void;
}

const draftFallback = new Map<string, string>();

export function ThreadReplyComposer({
  workspaceId,
  channelId,
  threadTs,
  channelName,
  isPrivate,
  isDm,
  sending,
  onSend,
  onFileUploaded,
}: ThreadReplyComposerProps) {
  const [alsoSendToChannel, setAlsoSendToChannel] = useState(false);
  const draftKey = `slacklite:thread-draft:${JSON.stringify([workspaceId, channelId, threadTs])}`;
  const [initialDraft] = useState(() => {
    try {
      return draftFallback.get(draftKey) ?? localStorage.getItem(draftKey) ?? "";
    } catch {
      return "";
    }
  });

  const saveDraft = (text: string) => {
    try {
      if (text.trim()) localStorage.setItem(draftKey, text);
      else localStorage.removeItem(draftKey);
      draftFallback.delete(draftKey);
    } catch (error) {
      draftFallback.set(draftKey, text);
      console.warn("Could not persist thread draft", error);
    }
  };

  return (
    <div className="shrink-0 pt-1">
      <OutboxQueueBar workspaceId={workspaceId} channelId={channelId} threadTs={threadTs} />
      <MessageComposer
        workspaceId={workspaceId}
        channelId={channelId}
        threadTs={threadTs}
        initialDraft={initialDraft}
        onDraftChange={saveDraft}
        compact
        placeholder="Reply to thread..."
        sending={sending}
        footerPrefix={
          <ThreadBroadcastCheckbox
            checked={alsoSendToChannel}
            channelName={channelName}
            isPrivate={isPrivate}
            isDm={isDm}
            onChange={setAlsoSendToChannel}
          />
        }
        onSend={async (text) => {
          const ok = await onSend(text, alsoSendToChannel);
          if (ok && alsoSendToChannel) setAlsoSendToChannel(false);
          return ok;
        }}
        onFileUploaded={onFileUploaded}
      />
    </div>
  );
}
