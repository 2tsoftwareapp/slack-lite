import { Check } from "lucide-react";
import type { Reaction } from "@/types";
import type { QuickPoll } from "./quickPoll";

interface QuickPollCardProps {
  poll: QuickPoll;
  authorName: string;
  reactions: Reaction[];
  ownUserId: string | null;
  onVote: (emojiName: string) => void;
}

/**
 * Slack Block Kit-inspired interactive channel poll card.
 * Votes are stored as native Slack number-emoji reactions so official Slack clients stay in sync.
 */
export function QuickPollCard({
  poll,
  authorName,
  reactions,
  ownUserId,
  onVote,
}: QuickPollCardProps) {
  const byEmoji = new Map(reactions.map((r) => [r.name, r]));
  const totalVotes = poll.options.reduce(
    (sum, opt) => sum + (byEmoji.get(opt.emojiName)?.count ?? 0),
    0,
  );
  const myVotedEmojis = poll.options
    .filter((opt) => ownUserId && byEmoji.get(opt.emojiName)?.users.includes(ownUserId))
    .map((opt) => opt.emojiName);

  const handleOptionClick = (emojiName: QuickPoll["options"][number]["emojiName"]) => {
    const alreadyVoted = myVotedEmojis.includes(emojiName);
    if (!poll.allowMultiple && !alreadyVoted && myVotedEmojis.length > 0) {
      // Single-choice poll: switch vote by removing previous option reaction(s) first.
      for (const prev of myVotedEmojis) onVote(prev);
    }
    onVote(emojiName);
  };

  return (
    <div
      data-quick-poll-card="true"
      className="mt-1.5 max-w-[520px] rounded-lg border border-[var(--sl-canvas-border)] border-l-[3px] border-l-[var(--sl-link)] bg-[var(--sl-canvas-surface)]/70 px-3.5 py-2.5"
    >
      <div className="mb-2">
        <div className="text-[15px] font-bold leading-snug text-[var(--sl-text-primary)]">
          {poll.question}
        </div>
        <div className="mt-0.5 text-[11px] text-[var(--sl-text-muted)]">
          {poll.allowMultiple ? "Multiple choice" : "Single choice"} · Poll created by{" "}
          <span className="font-medium text-[var(--sl-text-secondary)]">{authorName}</span>
        </div>
      </div>

      <div className="divide-y divide-[var(--sl-canvas-border)]/70 border-y border-[var(--sl-canvas-border)]/70">
        {poll.options.map((opt) => {
          const reaction = byEmoji.get(opt.emojiName);
          const count = reaction?.count ?? 0;
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const voted = myVotedEmojis.includes(opt.emojiName);
          const voterHint =
            count === 0
              ? "No votes"
              : voted
                ? count === 1
                  ? "You voted"
                  : `You + ${count - 1} ${count - 1 === 1 ? "other" : "others"}`
                : `${count} ${count === 1 ? "vote" : "votes"}`;

          return (
            <div key={opt.emojiName} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[13px] text-[var(--sl-text-primary)]">
                  <span className="shrink-0 text-sm leading-none">{opt.keycap}</span>
                  <span className="truncate font-semibold">{opt.label}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--sl-canvas-bg)]">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        voted ? "bg-[var(--sl-link)]" : "bg-[var(--sl-text-muted)]/60"
                      }`}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--sl-text-secondary)]">
                    {pct}%
                  </span>
                  <span className="shrink-0 text-[11px] text-[var(--sl-text-muted)]">
                    ({voterHint})
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-poll-option={opt.emojiName}
                data-poll-voted={voted ? "true" : "false"}
                onClick={() => handleOptionClick(opt.emojiName)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  voted
                    ? "border-[var(--sl-link)] bg-[var(--sl-link)]/15 text-[var(--sl-link)] hover:bg-[var(--sl-link)]/25"
                    : "border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-bg)] text-[var(--sl-text-primary)] hover:bg-[var(--sl-canvas-hover)]"
                }`}
              >
                {voted && <Check className="h-3 w-3" />}
                {voted ? "Voted" : "Vote"}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--sl-text-muted)]">
        <span data-poll-total-votes={totalVotes}>
          Total votes: <strong className="text-[var(--sl-text-secondary)]">{totalVotes}</strong>
        </span>
        <span>Synced via Slack reactions</span>
      </div>
    </div>
  );
}
