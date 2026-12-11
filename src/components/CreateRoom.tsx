import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Credentials } from '../../shared/types.js';
import { CreateTopicForm } from './CreateTopicForm.js';
import { CreateRoomForm } from './CreateRoomForm.js';
import '../landing.css';

export function CreateRoom({ onCreated }: {
  readonly onCreated: (credentials: Credentials, persisted: boolean) => void;
}) {
  const [panel, setPanel] = useState<'topic' | 'room' | null>(null);
  const [topicSlide, setTopicSlide] = useState<'copy' | 'back' | null>(null);
  const copyOpen = panel === 'topic' && topicSlide === 'copy';
  const headingRef = useRef<HTMLHeadingElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (panel === null) {
      dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLInputElement>('[data-initial-focus]')?.focus();
  }, [panel]);

  useLayoutEffect(() => {
    if (!copyOpen) return;
    headingRef.current?.focus();
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [copyOpen]);

  function closeOrGoBack() {
    if (busy) return;
    if (copyOpen) {
      setTopicSlide('back');
    } else {
      setTopicSlide(null);
      setPanel(null);
    }
  }

  return (
    <main className="draft-home">
      <section className="draft-home__content" aria-label="ドラフトをはじめる">
        <h1 className="draft-home__title" aria-label="ドラフト">
          <span aria-hidden="true">ド</span><span aria-hidden="true">ラ</span><span aria-hidden="true">フ</span><span aria-hidden="true">ト</span>
        </h1>
        <div className="draft-home__actions">
          <button type="button" className="draft-home__button draft-home__button--topic" onClick={() => setPanel('topic')}>リスト作成</button>
          <button type="button" className="draft-home__button draft-home__button--room" onClick={() => setPanel('room')}>ルーム作成</button>
        </div>
      </section>
      <a className="draft-home__github" href="https://github.com/hanjyou0811/draft_app" target="_blank" rel="noopener noreferrer" aria-label="GitHubでソースコードを見る">
        <img src="/icons/github.svg" width="56" height="56" alt="" />
      </a>
      <dialog
        ref={dialogRef}
        className="creation-dialog"
        aria-labelledby="create-title"
        onCancel={(event) => {
          event.preventDefault();
          closeOrGoBack();
        }}
      >
        <div className="creation-dialog__content">
          {!copyOpen && <button type="button" className="creation-dialog__close" aria-label="閉じる" disabled={busy} onClick={closeOrGoBack}>×</button>}
          <div className="creation-dialog__view" data-topic-slide={panel === 'topic' ? topicSlide : undefined}>
            {!copyOpen && <p className="step-label">{panel === 'topic' ? 'CREATE LIST' : 'CREATE ROOM'}</p>}
            <div className={copyOpen ? 'creation-dialog__back-heading' : undefined}>
              {copyOpen && <button type="button" className="creation-dialog__close creation-dialog__close--back" aria-label="リスト作成に戻る" onClick={closeOrGoBack}><span className="creation-dialog__back-symbol" aria-hidden="true">«</span></button>}
              <h2 ref={headingRef} id="create-title" tabIndex={-1}>{copyOpen ? 'リストコピー' : panel === 'topic' ? 'リストをつくる' : 'ドラフト会議をつくる'}</h2>
            </div>
            {panel === 'topic' && <CreateTopicForm copyOpen={copyOpen} onCopyOpenChange={open => setTopicSlide(open ? 'copy' : 'back')} onSaved={topic => setSelectedTopicId(topic.id)} onUseTopic={topic => { setSelectedTopicId(topic.id); setTopicSlide(null); setPanel('room'); }} onBusyChange={setBusy} />}
          </div>
          {panel === 'room' && <CreateRoomForm initialTopicId={selectedTopicId} onCreateTopic={() => setPanel('topic')} onCreated={onCreated} onBusyChange={setBusy} />}
        </div>
      </dialog>
    </main>
  );
}
