import { useLayoutEffect, useRef, useState } from 'react';
import type { Candidate, Outcome, RoomStatus } from '../../shared/types.js';
import type { VoteRank } from '../voteRanks.js';

const REVEAL_DURATION_MS = 1150;

/** The room fields the matrix reads; satisfied by both RoomView and the public results view. */
export interface MatrixRoom {
  readonly status: RoomStatus;
  readonly round: number;
  readonly attempt: number;
  readonly teamSize: number;
  readonly ownMemberId?: string | undefined;
  readonly candidates: readonly Candidate[];
  readonly members: readonly {
    readonly id: string;
    readonly name: string;
    readonly picks: readonly string[];
    readonly submitted?: boolean;
  }[];
  readonly history: readonly Outcome[];
}

/** Turns the team headers into vote buttons (voting) or rank badges (completed). */
export interface MatrixVote {
  readonly ownVote?: string | undefined;
  readonly ranks?: ReadonlyMap<string, VoteRank> | undefined;
  readonly disabled: boolean;
  /** Omitted once voting is closed. */
  readonly onVote?: ((memberId: string) => void) | undefined;
}

export function DraftMatrix({ room, revealHistory, concealReveal, vote }: {
  readonly room: MatrixRoom;
  readonly revealHistory: readonly Outcome[];
  readonly concealReveal: boolean;
  readonly vote?: MatrixVote | undefined;
}) {
  const [historyCell, setHistoryCell] = useState<{ round: number; memberId: string }>();
  const historyDialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (historyCell) historyDialog.current?.showModal();
  }, [historyCell]);

  const previousHistoryLength = useRef(revealHistory.length);
  const [revealOutcomes, setRevealOutcomes] = useState<readonly Outcome[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const row = scroll?.querySelector<HTMLTableRowElement>('tr[aria-current="step"]');
    const newReveal = revealHistory.length > previousHistoryLength.current &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!scroll || !row || newReveal || revealOutcomes.length > 0) return;
    const frame = scroll.getBoundingClientRect();
    const headerHeight = scroll.querySelector('thead')?.getBoundingClientRect().height ?? 0;
    const visibleTop = frame.top + headerHeight + 2;
    const bounds = row.getBoundingClientRect();
    if (bounds.top < visibleTop || bounds.bottom > frame.bottom - 2) scroll.scrollTop += bounds.top - visibleTop;
  }, [room.round, room.status, revealHistory.length, revealOutcomes.length]);

  useLayoutEffect(() => {
    const start = previousHistoryLength.current;
    previousHistoryLength.current = revealHistory.length;
    if (start >= revealHistory.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setRevealOutcomes(revealHistory.slice(start));
  }, [revealHistory]);

  useLayoutEffect(() => {
    if (revealOutcomes.length === 0) return;
    const timer = window.setTimeout(() => setRevealOutcomes([]), REVEAL_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [revealOutcomes]);
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const ownHeader = scroll?.querySelector<HTMLTableCellElement>('thead th[data-own="true"]');
    if (!scroll || !ownHeader) return;
    const frame = scroll.getBoundingClientRect();
    const bounds = ownHeader.getBoundingClientRect();
    if (bounds.left < frame.left || bounds.right > frame.right) scroll.scrollLeft += bounds.left - frame.left - 12;
  }, [room.ownMemberId]);
  const ranks = vote?.ranks;
  // Once voting closes, order teams by rank from the left (ties keep seat order).
  const members = ranks
    ? [...room.members].sort((a, b) => (ranks.get(a.id)?.rank ?? 0) - (ranks.get(b.id)?.rank ?? 0))
    : room.members;
  const ranked = ranks !== undefined;
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (ranked && scroll) scroll.scrollLeft = 0;
  }, [ranked]);
  const candidateNames = new Map(room.candidates.map(candidate => [candidate.id, candidate.name]));
  const revealByCell = new Map<string, Outcome>();
  for (const outcome of revealOutcomes) {
    for (const memberId of outcome.memberIds) revealByCell.set(`${outcome.round}:${memberId}`, outcome);
  }
  const historyMember = room.members.find(member => member.id === historyCell?.memberId);
  const attempts = historyCell
    ? room.history.filter(outcome => outcome.round === historyCell.round && outcome.memberIds.includes(historyCell.memberId))
    : [];

  return (
    <>
      <div ref={scrollRef} className="draft-matrix-scroll" role="region" aria-label="ドラフト結果の表" tabIndex={0}>
        <table className="draft-matrix" aria-label="ドラフト結果" style={{ minWidth: `${12 + members.length * 162}px` }}>
          <thead><tr>{members.map(member => {
            const own = member.id === room.ownMemberId;
            const rank = vote?.ranks?.get(member.id);
            const voted = vote?.ownVote === member.id;
            const onVote = own ? undefined : vote?.onVote;
            return (
              <th key={member.id} scope="col" data-own={own ? 'true' : undefined} data-rank={rank?.rank} aria-label={`${member.name}のチーム`}>
                {rank && (
                  <span className="draft-matrix__rank">
                    {rank.rank <= 3
                      ? <img className="draft-matrix__medal" src={`/ranking0${rank.rank}.svg`} alt={`${rank.rank}位`} width={46} height={56} />
                      : <span className="draft-matrix__place">{rank.rank}位</span>}
                    <small>{rank.count}票</small>
                  </span>
                )}
                {onVote ? (
                  <button
                    type="button"
                    className="draft-matrix__team draft-matrix__team--vote"
                    aria-label={`${member.name}に投票`}
                    aria-pressed={voted}
                    disabled={vote?.disabled}
                    onClick={() => onVote(member.id)}
                  >
                    <strong>{member.name}</strong>
                    {voted && <span className="draft-matrix__voted" aria-hidden="true">投票中</span>}
                  </button>
                ) : (
                  <span className="draft-matrix__team">
                    <strong>{member.name}</strong>
                    {voted && <span className="draft-matrix__voted">投票済み</span>}
                  </span>
                )}
              </th>
            );
          })}</tr></thead>
          <tbody>{Array.from({ length: room.teamSize }, (_, index) => {
            const round = index + 1;
            const current = room.status === 'drafting' && room.round === round;
            return <tr key={round} aria-label={`第${round}巡`} aria-current={current ? 'step' : undefined}>
              {members.map(member => {
                const candidateId = member.picks[index];
                const own = member.id === room.ownMemberId;
                const status = current ? member.submitted ? '指名済み' : own && room.attempt > 1 ? '再指名待ち' : '選択中' : '—';
                const reveal = revealByCell.get(`${round}:${member.id}`);
                const candidateName = candidateId ? candidateNames.get(candidateId) : undefined;
                const cardContent = candidateName ? <><strong>{candidateName}</strong>{current && <small>獲得済み</small>}</>
                  : <span className={own && current ? 'matrix-own-status' : 'matrix-pending'}>{status}</span>;
                return <td key={member.id} data-own={own ? 'true' : undefined}>
                  <button
                    className="draft-matrix__card"
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`${member.name}の第${round}巡の指名履歴${candidateName ? `、${candidateName}` : current ? `、${status}` : ''}`}
                    onClick={() => setHistoryCell({ round, memberId: member.id })}
                  >
                    {reveal ? (
                      <span className="draft-matrix__reveal" key={reveal.attempt} aria-hidden="true">
                        <span className="draft-matrix__reveal-result">
                          {concealReveal ? cardContent : <>
                            <strong>{candidateNames.get(reveal.candidateId)}</strong>
                            <small>{reveal.winnerId === member.id ? '獲得' : '抽選で外れ'}</small>
                          </>}
                        </span>
                        <span className="draft-matrix__tape" />
                      </span>
                    ) : cardContent}
                  </button>
                </td>;
              })}
            </tr>;
          })}</tbody>
        </table>
      </div>
      <dialog ref={historyDialog} className="room-history-dialog" aria-labelledby="matrix-history-title" onClose={() => setHistoryCell(undefined)}>
        <div className="room-history-content">
          <button className="room-text-button" type="button" onClick={() => historyDialog.current?.close()}>閉じる</button>
          {historyCell && <>
            <h2 id="matrix-history-title">{historyMember?.name}の指名履歴（第{historyCell.round}巡）</h2>
            {attempts.length === 0 ? <p>この巡の公開された指名履歴はまだありません。</p> : (
              <ol className="matrix-history-attempts">
                {attempts.map(outcome => (
                  <li key={outcome.attempt}>
                    <span>{outcome.attempt === 1 ? '初回指名' : `再指名${outcome.attempt - 1}回目`}</span>
                    <strong>{candidateNames.get(outcome.candidateId)}</strong>
                    <span>{outcome.winnerId === historyCell.memberId ? '獲得' : '抽選で外れ'}</span>
                  </li>
                ))}
              </ol>
            )}
          </>}
        </div>
      </dialog>
    </>
  );
}
