export function ResultsHeading({ completed, totalVotes, ownVoteName, isParticipant, busy, disabled, onCloseVoting }: {
  readonly completed: boolean;
  readonly totalVotes: number;
  readonly ownVoteName?: string | undefined;
  /** Participants cannot vote for their own team. */
  readonly isParticipant: boolean;
  readonly busy: boolean;
  readonly disabled: boolean;
  /** Present only for the host while voting is open. */
  readonly onCloseVoting?: (() => void) | undefined;
}) {
  const summary = completed
    ? `投票 ${totalVotes}票の結果`
    : ownVoteName
      ? `${ownVoteName}に投票中 · 現在 ${totalVotes}票`
      : `プレイヤー名を押して投票${isParticipant ? '（自分のチームには投票できません）' : ''} · 現在 ${totalVotes}票`;
  return (
    <div className="draft-board__heading">
      <h1 id="draft-title" className={completed ? undefined : 'results-heading__voting'}>{completed ? 'ドラフト完了' : '投票'}</h1>
      <p role="status" aria-live="polite">{summary}</p>
      {!completed && onCloseVoting && (
        <button className="room-primary-button results-heading__close" type="button" disabled={disabled || busy} onClick={onCloseVoting}>
          {busy ? '処理中…' : '投票を締め切る'}
        </button>
      )}
    </div>
  );
}
