import { useMemo } from 'react';

import type { Candidate, VoteCount } from '../../shared/types.js';

interface VotingTeam {
  readonly id: string;
  readonly name: string;
  readonly isHost: boolean;
  readonly picks: readonly string[];
}

interface VotingPanelProps {
  readonly status: 'voting' | 'completed';
  readonly teamSize: number;
  readonly candidates: readonly Candidate[];
  readonly members: readonly VotingTeam[];
  readonly totalVotes: number;
  readonly ownVote?: string;
  readonly voteCounts?: readonly VoteCount[];
  /** The viewer's own team, which cannot be voted for. Omitted for public viewers. */
  readonly ownMemberId?: string;
  readonly isHost: boolean;
  readonly busy: boolean;
  readonly disabled?: boolean;
  readonly onVote: (targetMemberId: string) => void;
  readonly onCloseVoting?: () => void;
}

interface RankedTeam extends VotingTeam {
  readonly count: number;
  readonly rank: number;
}

function rankTeams(members: readonly VotingTeam[], voteCounts: readonly VoteCount[]): RankedTeam[] {
  const counts = new Map(voteCounts.map((entry) => [entry.memberId, entry.count]));
  const ordered = members
    .map((member) => ({ ...member, count: counts.get(member.id) ?? 0 }))
    .sort((a, b) => b.count - a.count);
  let rank = 0;
  let previousCount = Number.NaN;
  return ordered.map((team, index) => {
    if (team.count !== previousCount) {
      rank = index + 1;
      previousCount = team.count;
    }
    return { ...team, rank };
  });
}

export function VotingPanel({
  status,
  teamSize,
  candidates,
  members,
  totalVotes,
  ownVote,
  voteCounts,
  ownMemberId,
  isHost,
  busy,
  disabled = false,
  onVote,
  onCloseVoting,
}: VotingPanelProps) {
  const candidateNames = useMemo(() => new Map(candidates.map((candidate) => [candidate.id, candidate.name])), [candidates]);
  const completed = status === 'completed';
  const ranked = useMemo(
    () => (completed && voteCounts ? rankTeams(members, voteCounts) : undefined),
    [completed, members, voteCounts],
  );
  const displayTeams: readonly (VotingTeam & { count?: number; rank?: number })[] = ranked ?? members;

  return (
    <section className="voting-panel" aria-labelledby="voting-title">
      <div className="voting-panel__heading">
        <h2 id="voting-title">{completed ? '最終順位' : 'ドラフト結果に投票'}</h2>
        <p className="voting-panel__summary" role="status" aria-live="polite">
          {completed
            ? `投票は締め切られました（${totalVotes}票）`
            : `気に入ったチームに1票を入れてください（現在 ${totalVotes}票）`}
        </p>
      </div>

      <ol className="voting-grid">
        {displayTeams.map((team) => {
          const isOwn = ownMemberId !== undefined && team.id === ownMemberId;
          const voted = ownVote === team.id;
          return (
            <li
              key={team.id}
              className={`voting-card ${voted ? 'voting-card--voted' : ''} ${completed && team.rank === 1 ? 'voting-card--winner' : ''}`}
            >
              <header className="voting-card__header">
                {completed && team.rank !== undefined && (
                  <span className="voting-rank" aria-label={`${team.rank}位`}>
                    {team.rank === 1 ? '🏆' : ''}{team.rank}位
                  </span>
                )}
                <h3>{team.name}のチーム</h3>
                {team.isHost && <span className="voting-tag">作成者</span>}
                {isOwn && <span className="voting-tag voting-tag--own">あなた</span>}
              </header>
              <ol className="voting-card__picks">
                {Array.from({ length: teamSize }, (_, index) => {
                  const pick = team.picks[index];
                  return (
                    <li key={index}>
                      <span>{index + 1}</span>
                      {pick === undefined ? <em>指名待ち</em> : <strong>{candidateNames.get(pick) ?? pick}</strong>}
                    </li>
                  );
                })}
              </ol>
              {completed ? (
                <p className="voting-card__count">{team.count ?? 0}票</p>
              ) : isOwn ? (
                <p className="voting-card__count voting-card__count--self">自分のチームには投票できません</p>
              ) : (
                <button
                  type="button"
                  className={`voting-vote-button ${voted ? 'voting-vote-button--active' : ''}`}
                  aria-pressed={voted}
                  disabled={disabled || busy}
                  onClick={() => onVote(team.id)}
                >
                  {voted ? '投票中' : `${team.name}に投票`}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {!completed && isHost && onCloseVoting && (
        <div className="voting-panel__actions">
          <button
            type="button"
            className="room-primary-button"
            disabled={disabled || busy}
            onClick={onCloseVoting}
          >
            {busy ? '処理中…' : '投票を締め切って結果を発表'}
          </button>
          <p className="voting-panel__note">締め切ると順位が確定し、ドラフトが完了します。</p>
        </div>
      )}
    </section>
  );
}
