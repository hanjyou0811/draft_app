import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import type { Outcome, RoomView } from '../shared/types.js';
import { DraftRoom } from '../src/components/DraftRoom.js';
import '../src/styles.css';

const multipleConflicts = new URLSearchParams(location.search).get('scenario') === 'multiple';
const members: RoomView['members'] = [
  { id: 'host', name: 'チーム青', isHost: true, picks: [], submitted: false },
  { id: 'red', name: 'チーム赤', isHost: false, picks: [], submitted: false },
  { id: 'green', name: 'チーム緑', isHost: false, picks: [], submitted: false },
  ...(multipleConflicts ? [
    { id: 'yellow', name: 'チーム黄', isHost: false, picks: [], submitted: false },
    { id: 'purple', name: 'チーム紫', isHost: false, picks: [], submitted: false },
  ] : []),
];

const initialRoom: RoomView = {
  id: 'auto-conflict-preview',
  topic: '好きな食べ物',
  status: 'drafting',
  teamSize: 3,
  round: 1,
  attempt: 1,
  version: 1,
  ownMemberId: 'host',
  members,
  candidates: [
    { id: 'ramen', name: 'ラーメン' },
    { id: 'sushi', name: '寿司' },
    { id: 'curry', name: 'カレー' },
    { id: 'gyoza', name: '餃子' },
    { id: 'udon', name: 'うどん' },
  ],
  eligibleMemberIds: members.map(member => member.id),
  history: [],
};

function AutoConflictPreview() {
  const [room, setRoom] = useState(initialRoom);
  function pick(candidateId: string) {
    setRoom(current => {
      if (current.history.length > 0) return current;
      const history: Outcome[] = [{
        round: current.round,
        attempt: current.attempt,
        candidateId,
        memberIds: multipleConflicts ? current.eligibleMemberIds.slice(0, 3) : current.eligibleMemberIds,
        winnerId: 'host',
      }];
      const otherCandidate = current.candidates.find(candidate => candidate.id !== candidateId);
      if (multipleConflicts && otherCandidate) history.push({
        round: current.round,
        attempt: current.attempt,
        candidateId: otherCandidate.id,
        memberIds: current.eligibleMemberIds.slice(3),
        winnerId: 'yellow',
      });
      const winners = new Map(history.map(outcome => [outcome.winnerId, outcome.candidateId]));
      return {
        ...current,
        attempt: current.attempt + 1,
        version: current.version + 1,
        members: current.members.map(member => {
          const won = winners.get(member.id);
          return won ? { ...member, picks: [...member.picks, won] } : member;
        }),
        eligibleMemberIds: current.eligibleMemberIds.filter(id => !winners.has(id)),
        history,
      };
    });
  }

  return (
    <div className="app-shell">
      <DraftRoom room={room} syncStatus="synced" busy={false} onPick={pick} />
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('The preview root is missing.');
createRoot(root).render(<AutoConflictPreview />);
