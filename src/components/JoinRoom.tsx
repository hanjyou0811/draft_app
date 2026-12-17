import { useEffect, useRef, useState, type FormEvent } from 'react';

import type { Credentials } from '../../shared/types.js';
import { api, ApiError, canPersistCredentials, saveCredentials, readCredentialState, type InvitationInfo } from '../api.js';
import { RoomLoading } from './RoomLoading.js';

export function JoinRoom({ inviteKey, onJoined }: {
  readonly inviteKey: string;
  readonly onJoined: (credentials: Credentials, persisted: boolean) => void;
}) {
  const [info, setInfo] = useState<InvitationInfo>();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const onJoinedRef = useRef(onJoined);
  onJoinedRef.current = onJoined;

  useEffect(() => {
    let active = true;
    setInfo(undefined);
    setError(undefined);
    api.getInvitationInfo(inviteKey).then((value) => {
      if (!active) return;
      const existing = readCredentialState(value.roomId);
      if (existing) onJoinedRef.current(existing.credentials, existing.persisted);
      else setInfo(value);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof ApiError ? cause.message : '会議を確認できませんでした。');
    });
    return () => { active = false; };
  }, [inviteKey]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || info === undefined) return;
    setError(undefined);
    if (!canPersistCredentials()) {
      setError('このブラウザーでは参加情報を保存できません。ブラウザーの保存設定を確認してください。');
      return;
    }
    setBusy(true);
    try {
      const credentials = await api.joinInvitation(inviteKey, name);
      onJoined(credentials, saveCredentials(credentials));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : '参加できませんでした。');
      setBusy(false);
    }
  };

  if (error && info === undefined) return <main className="center-card"><section className="paper-card"><h1>招待リンクを確認</h1><p className="alert alert--error" role="alert">{error}</p><a href="/">新しい会議を作る</a></section></main>;
  if (info === undefined) return <RoomLoading message="会議を確認しています…" />;
  if (info.status !== 'waiting') return <main className="center-card"><section className="paper-card"><h1>この会議は開始済みです</h1><p>この端末には参加情報がありません。参加済みの端末から開いてください。</p><a href="/">新しい会議を作る</a></section></main>;

  return (
    <main className="center-card">
      <section className="paper-card join-card" aria-labelledby="join-title">
        <h1 id="join-title">ドラフト会議に参加</h1>
        {info.topic && <p className="room-topic"><span>リスト</span>{info.topic}</p>}
        <p>{info.participantCount}チームが待機中です。</p>
        <form onSubmit={(event) => void submit(event)}>
          <label><span className="required-mark" aria-hidden="true">*</span>プレイヤー名<input value={name} onChange={(event) => setName(event.target.value)} maxLength={30} required autoComplete="nickname" /></label>
          {error && <p className="alert alert--error" role="alert">{error}</p>}
          <button className="room-primary-button" disabled={busy} type="submit">{busy ? '参加中…' : '参加する'}</button>
        </form>
      </section>
    </main>
  );
}
