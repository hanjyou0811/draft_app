import type { RoomView } from '../../shared/types.js';
import type { SyncStatus } from '../useRoom.js';
import { ConnectionStatus } from './ConnectionStatus.js';
import '../room-workspace.css';

type RoomHeaderProps =
  | { readonly room: RoomView; readonly syncStatus: SyncStatus }
  | { readonly room?: undefined; readonly syncStatus?: undefined };

export function RoomHeader({ room, syncStatus }: RoomHeaderProps) {
  return (
    <header className={room ? 'room-header' : 'room-header site-header'}>
      <a className="room-brand" href="/" aria-label="ドラフト トップ">ドラフト</a>
      {room && <p className="room-topic" title={room.topic || 'ドラフト会議'}>{room.topic || 'ドラフト会議'}</p>}
      {syncStatus && <ConnectionStatus status={syncStatus} />}
    </header>
  );
}
