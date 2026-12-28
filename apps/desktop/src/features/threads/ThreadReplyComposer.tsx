import { useState } from "react";
import { MessageComposer } from "@/features/messages/MessageComposer";
import { OutboxQueueBar } from "@/features/messages/OutboxQueueBar";
import { ThreadBroadcastCheckbox } from "./ThreadBroadcastCheckbox";
import { useThreadComposerDraft } from "./useThreadComposerDraft";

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
  const draft = useThreadComposerDraft(workspaceId, channelId, threadTs);

  return (
    <div className="shrink-0 pt-1">
      <OutboxQueueBar workspaceId={workspaceId} channelId={channelId} threadTs={threadTs} />
      <MessageComposer
        workspaceId={workspaceId}
        channelId={channelId}
        threadTs={threadTs}
        {...draft}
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
