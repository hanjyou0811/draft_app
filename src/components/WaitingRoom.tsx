import { useId, useRef, useState } from 'react';

import type { Credentials, RoomView } from '../../shared/types.js';
import type { SyncStatus } from '../useRoom.js';
import { InvitationPanel } from './InvitationPanel.js';
import { RoomHeader } from './RoomHeader.js';

interface WaitingRoomProps {
  readonly room: RoomView;
  readonly credentials: Credentials;
  readonly syncStatus: SyncStatus;
  readonly busy: boolean;
  readonly onStart: () => void;
  readonly onAddCandidates: (names: string, onAdded: () => void) => Promise<void>;
}

const tabs = [
  { id: 'participants', label: '参加者' },
  { id: 'candidates', label: '候補リスト' },
  { id: 'invite', label: '招待URL' },
] as const;
type WaitingTab = (typeof tabs)[number]['id'];

export function WaitingRoom({ room, credentials, syncStatus, busy, onStart, onAddCandidates }: WaitingRoomProps) {
  const [newCandidates, setNewCandidates] = useState('');
  const [addingCandidates, setAddingCandidates] = useState(false);
  const [additionNotice, setAdditionNotice] = useState('');
  const [activeTab, setActiveTab] = useState<WaitingTab>('participants');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();
  const own = room.members.find((member) => member.id === room.ownMemberId);
  const required = room.members.length * room.teamSize;
  const shortage = Math.max(0, required - room.candidates.length);
  const ready = room.members.length >= 2 && shortage === 0;


  return (
    <main className="room-workspace waiting-workspace">
      <RoomHeader room={room} syncStatus={syncStatus} />
      <section className="waiting-content" aria-labelledby={`${id}-heading`}>
        <div className="waiting-heading">
          <h1 id={`${id}-heading`}>ドラフト待機室</h1>
        </div>
        <div className="waiting-tabs" role="tablist" aria-label="待機室の表示">
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(element) => { tabRefs.current[index] = element; }}
              className="waiting-tab"
              type="button"
              role="tab"
              id={`${id}-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`${id}-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => {
                let next: number;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;
                event.preventDefault();
                setActiveTab(tabs[next]!.id);
                tabRefs.current[next]?.focus();
              }}
            >{tab.label}{tab.id === 'participants' ? ` ${room.members.length}人` : tab.id === 'candidates' ? ` ${room.candidates.length}項目` : ''}</button>
          ))}
        </div>
        <div className="waiting-frame">
          <div className="waiting-panel" role="tabpanel" id={`${id}-panel-${activeTab}`} aria-labelledby={`${id}-tab-${activeTab}`} tabIndex={0}>
            {activeTab === 'participants' && (
              <table className="waiting-members">
                <thead><tr><th scope="col">参加者</th></tr></thead>
                <tbody>{room.members.map((member) => (
                  <tr key={member.id} data-own={member.id === room.ownMemberId ? 'true' : undefined}>
                    <td className="waiting-member-name"><strong>{member.name}</strong>{member.id === room.ownMemberId && <span className="waiting-member-badge">あなた</span>}{member.isHost && <span className="waiting-member-badge">主催者</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
            {activeTab === 'candidates' && (
              <section aria-label="候補一覧">
                <h2>候補一覧 <span>{room.candidates.length}項目</span></h2>
                {own?.isHost && <details className="waiting-add-candidates">
                  <summary>候補を追加</summary>
                  <form onSubmit={async event => {
                    event.preventDefault();
                    if (busy || addingCandidates || syncStatus !== 'synced' || !newCandidates.trim()) return;
                    setAddingCandidates(true);
                    setAdditionNotice('');
                    try {
                      await onAddCandidates(newCandidates, () => {
                        setNewCandidates('');
                        setAdditionNotice('候補を追加しました。');
                      });
                    } finally {
                      setAddingCandidates(false);
                    }
                  }}>
                    <label htmlFor={`${id}-new-candidates`}>追加する候補</label>
                    <textarea id={`${id}-new-candidates`} rows={3} required value={newCandidates} onChange={event => setNewCandidates(event.target.value)} placeholder="1行に1項目ずつ入力" disabled={addingCandidates} />
                    <button className="secondary-button" type="submit" disabled={busy || addingCandidates || syncStatus !== 'synced' || !newCandidates.trim()}>{addingCandidates ? '追加中…' : '追加する'}</button>
                    {additionNotice && <p className="topic-help" role="status">{additionNotice}</p>}
                  </form>
                </details>}
                <ol className="waiting-candidates">{room.candidates.map((candidate, index) => (
                  <li className="waiting-candidate" key={candidate.id}><span>{String(index + 1).padStart(3, '0')}</span><strong>{candidate.name}</strong></li>
                ))}</ol>
              </section>
            )}
            {activeTab === 'invite' && (
              own?.isHost
                ? <InvitationPanel credentials={credentials} version={room.version} />
                : <p>招待リンクは主催者から受け取ってください。</p>
            )}
          </div>
        </div>
        <p className="waiting-summary">参加者 {room.members.length}人 · 候補 {room.candidates.length}項目 · 各チーム {room.teamSize}項目まで指名可能</p>
        <footer className="waiting-actions">
          <div className="waiting-readiness" aria-live="polite">
            {room.members.length < 2 && <p>あと1チーム以上の参加を待っています</p>}
            {shortage > 0 && <p>開始には候補があと{shortage}項目必要です（必要{required}項目／現在{room.candidates.length}項目）。</p>}
            {!own?.isHost && <p>主催者の開始を待っています</p>}
            {own?.isHost && ready && <p>参加者が揃ったら開始できます</p>}
            {syncStatus !== 'synced' && <p>接続の復旧を待っています</p>}
          </div>
          <button className="room-primary-button" type="button" onClick={onStart} disabled={!own?.isHost || !ready || syncStatus !== 'synced' || busy}>{busy && !addingCandidates ? '開始中…' : 'ドラフトを開始'}</button>
        </footer>
      </section>
    </main>
  );
}
