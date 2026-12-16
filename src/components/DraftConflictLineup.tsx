import { useEffect, useState } from 'react';

import type { Outcome, PublicMember } from '../../shared/types.js';

const CANDIDATE_DELAY_MS = 480;
const HEADING_DELAY_MS = CANDIDATE_DELAY_MS + 120;
const TEAM_START_MS = HEADING_DELAY_MS + 1000;
const TEAM_STEP_MS = 220;
const SPIN_INTERVALS = [110, 110, 110, 110, 110, 110, 120, 130, 145, 160, 180, 210, 245, 290, 340];

function spinStart(teamCount: number): number {
  return TEAM_START_MS + (teamCount - 1) * TEAM_STEP_MS + 380;
}

export function conflictResultDelay(teamCount: number): number {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 2600;
  return spinStart(Math.max(3, teamCount)) + SPIN_INTERVALS.reduce((sum, interval) => sum + interval, 0) + 240;
}

export function DraftConflictLineup({ titleId, candidate, conflict, members, resultVisible }: {
  readonly titleId: string;
  readonly candidate: string | undefined;
  readonly conflict: Outcome;
  readonly members: readonly PublicMember[];
  readonly resultVisible: boolean;
}) {
  const teams = members.filter(member => conflict.memberIds.includes(member.id));
  const teamCount = teams.length;
  const [highlighted, setHighlighted] = useState<number>();

  useEffect(() => {
    if (resultVisible || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let elapsed = spinStart(teamCount);
    const timers = SPIN_INTERVALS.map((interval, index) => {
      const timer = window.setTimeout(() => setHighlighted(index % teamCount), elapsed);
      elapsed += interval;
      return timer;
    });
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [resultVisible, teamCount]);

  return (
    <div className="draft-conflict__lineup" data-result-visible={resultVisible}>
      <p className="draft-conflict__candidate" style={{ animationDelay: resultVisible ? undefined : `${CANDIDATE_DELAY_MS}ms` }}>指名候補 <strong>{candidate}</strong></p>
      <h2 id={titleId} className="draft-conflict__heading" style={{ animationDelay: resultVisible ? undefined : `${HEADING_DELAY_MS}ms` }}>{teamCount}チームの指名が重なりました</h2>
      <ul className="draft-conflict__teams" aria-label="競合したチーム">
        {teams.map((team, index) => {
          const winner = resultVisible && team.id === conflict.winnerId;
          return (
            <li
              key={team.id}
              data-winner={winner}
              data-rolling={!resultVisible && highlighted === index}
              style={{ animationDelay: resultVisible ? undefined : `${TEAM_START_MS + index * TEAM_STEP_MS}ms` }}
            >
              {team.name}{winner ? '（獲得）' : ''}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
