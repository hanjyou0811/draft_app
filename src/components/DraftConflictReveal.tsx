import { useEffect, useId, useRef, useState } from 'react';

import type { Outcome, RoomView } from '../../shared/types.js';

export function DraftConflictReveal({ room, onDismiss }: {
  readonly room: RoomView;
  readonly onDismiss: () => void;
}) {
  const titleId = useId();
  const observedHistoryLength = useRef(room.history.length);
  const [conflicts, setConflicts] = useState<readonly Outcome[]>([]);
  const [step, setStep] = useState<number>();
  const [review, setReview] = useState<{ index: number; direction: number }>();
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const lastStep = conflicts.length * 2 - 1;
  const reviewing = conflicts.length > 1 && step === lastStep;
  const conflictIndex = review?.index ?? (step === undefined ? -1 : Math.floor(step / 2));
  const conflict = conflicts[conflictIndex];
  const resultVisible = step !== undefined && step % 2 === 1;

  useEffect(() => {
    const added = room.history.slice(observedHistoryLength.current);
    observedHistoryLength.current = room.history.length;
    const contested = added.filter(outcome => outcome.memberIds.length > 1);
    if (contested.length === 0) return;
    setConflicts(current => [...current, ...contested]);
    setReview(undefined);
  }, [room.history]);

  useEffect(() => {
    if (conflicts.length === 0 || step !== undefined) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setStep(0), reduceMotion ? 0 : 1200);
    return () => window.clearTimeout(timer);
  }, [conflicts.length, step]);

  useEffect(() => {
    if (step === undefined) return;
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    if (step >= lastStep) return;
    const timer = window.setTimeout(() => setStep(step + 1), resultVisible ? 1600 : 1100);
    return () => window.clearTimeout(timer);
  }, [step, lastStep, resultVisible]);

  function closeReview() {
    setConflicts([]);
    setStep(undefined);
    setReview(undefined);
    touchStart.current = null;
    onDismiss();
  }

  function moveReview(direction: number) {
    if (!reviewing) return;
    setReview(current => {
      const index = current?.index ?? conflicts.length - 1;
      const next = index + direction;
      return next < 0 || next >= conflicts.length ? current : { index: next, direction };
    });
  }

  const candidate = room.candidates.find(item => item.id === conflict?.candidateId);
  const winner = room.members.find(member => member.id === conflict?.winnerId);

  return (
    <dialog
      ref={dialog}
      className="room-history-dialog draft-conflict"
      aria-labelledby={titleId}
      onClose={closeReview}
      onKeyDown={event => {
        if (!reviewing || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        event.preventDefault();
        moveReview(event.key === 'ArrowLeft' ? -1 : 1);
      }}
    >
      <div className="room-history-content">
        <button className="room-text-button" type="button" onClick={() => dialog.current?.close()}>閉じる</button>
        {conflict && <>
          {conflicts.length > 1 && <p className="topic-help">競合 {conflictIndex + 1} / {conflicts.length}</p>}
          <div className="draft-conflict__viewport"
            onTouchStart={event => {
              if (!reviewing || event.touches.length !== 1) return;
              const touch = event.touches[0]!;
              touchStart.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchCancel={() => { touchStart.current = null; }}
            onTouchEnd={event => {
              const start = touchStart.current;
              touchStart.current = null;
              const touch = event.changedTouches[0];
              if (!start || !touch) return;
              const dx = touch.clientX - start.x;
              const dy = touch.clientY - start.y;
              if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) moveReview(dx < 0 ? 1 : -1);
            }}
          >
            <div key={conflictIndex} className="draft-conflict__slide" data-direction={review?.direction}>
              <p>指名候補 <strong>{candidate?.name}</strong></p>
              <h2 id={titleId}>{conflict.memberIds.length}チームの指名が重なりました</h2>
              <ul key={conflict.candidateId} className="draft-conflict__teams" aria-label="競合したチーム">
                {room.members.filter(member => conflict.memberIds.includes(member.id)).map(member => (
                  <li key={member.id} data-winner={resultVisible && member.id === conflict.winnerId}>
                    {member.name}{resultVisible && member.id === conflict.winnerId ? '（獲得）' : ''}
                  </li>
                ))}
              </ul>
              <p className="draft-conflict__outcome" role="status">
                {resultVisible ? `${winner?.name}が獲得しました。この候補を獲得できなかったチームは再指名です。` : '抽選中…'}
              </p>
            </div>
          </div>
          {reviewing && (
            <nav className="draft-conflict__navigation" aria-label="競合結果の切り替え">
              <button className="secondary-button" type="button" disabled={conflictIndex === 0} onClick={() => moveReview(-1)}>前へ</button>
              <button className="secondary-button" type="button" disabled={conflictIndex === conflicts.length - 1} onClick={() => moveReview(1)}>次へ</button>
            </nav>
          )}
        </>}
      </div>
    </dialog>
  );
}
