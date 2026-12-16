import type { ReactNode } from 'react';
import type { RoomView } from '../../shared/types.js';
import type { SyncStatus } from '../useRoom.js';
import { ConnectionStatus } from './ConnectionStatus.js';
import '../room-workspace.css';

type RoomHeaderProps =
  | { readonly room: RoomView; readonly syncStatus: SyncStatus; readonly topicAction?: ReactNode }
  | { readonly room?: undefined; readonly syncStatus?: undefined; readonly topicAction?: undefined };

export function RoomHeader({ room, syncStatus, topicAction }: RoomHeaderProps) {
  return (
    <header className={room ? 'room-header' : 'room-header site-header'}>
      <a className="room-brand" href="/" aria-label="ドラフト トップ">ドラフト</a>
      {room && (
        <div className="room-header__topic">
          <p className="room-topic" title={room.topic || 'ドラフト会議'}>{room.topic ? `お題 : ${room.topic}` : 'ドラフト会議'}</p>
          {topicAction}
        </div>
      )}
      {syncStatus && <ConnectionStatus status={syncStatus} />}
    </header>
  );
}
