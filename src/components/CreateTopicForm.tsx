import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { SavedTopic } from '../../shared/types.js';
import { api, ApiError } from '../api.js';
import { Button } from './ui/Button.js';
import { HelpButton } from './ui/HelpButton.js';
import { PublicTopicCopy } from './PublicTopicCopy.js';

export function CreateTopicForm({ onSaved, onUseTopic, onBusyChange, copyOpen, onCopyOpenChange }: {
  readonly onSaved: (topic: SavedTopic) => void;
  readonly onUseTopic: (topic: SavedTopic) => void;
  readonly onBusyChange: (busy: boolean) => void;
  readonly copyOpen: boolean;
  readonly onCopyOpenChange: (open: boolean) => void;
}) {
  const [title, setTitle] = useState('');
  const [names, setNames] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const namesRef = useRef<HTMLTextAreaElement>(null);
  const copyCardRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<'card' | 'names' | null>(null);
  useLayoutEffect(() => {
    if (copyOpen || returnFocus.current === null) return;
    (returnFocus.current === 'names' ? namesRef : copyCardRef).current?.focus();
    returnFocus.current = null;
  }, [copyOpen]);
  const [copyNotice, setCopyNotice] = useState('');
  const [copiedSourceCount, setCopiedSourceCount] = useState(0);
  const [saved, setSaved] = useState<SavedTopic>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const candidateCount = useMemo(() => names.split(/\r?\n/u).filter(value => value.trim()).length, [names]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(undefined);
    setBusy(true);
    onBusyChange(true);
    try {
      const topic = await api.createTopic({ title, names, isPublic });
      setSaved(topic);
      onSaved(topic);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'リストを保存できませんでした。');
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  if (saved) return (
    <div className="topic-saved">
      <p className="topic-saved__notice" role="status">リストを保存しました。</p>
      <p className="topic-saved__title">{saved.title}</p>
      <p className="topic-help">候補 {saved.candidates.length}項目 · {saved.isPublic ? '公開' : '非公開'}</p>
      <Button onClick={() => onUseTopic(saved)}>このリストでルーム作成</Button>
    </div>
  );

  return (
    <div className="topic-slide-track">
      <form className="topic-slide-form" inert={copyOpen} hidden={copyOpen} onSubmit={event => void submit(event)}>
        <fieldset className="creation-fields" disabled={busy}>
          <div>
            <div className="field-help-row">
              <label htmlFor="topic-name"><span className="required-mark" aria-hidden="true">*</span>リスト名</label>
              <HelpButton label="リスト名のヘルプ">リスト名は1〜100文字で入力してください。</HelpButton>
            </div>
            <input id="topic-name" data-initial-focus value={title} onChange={event => setTitle(event.target.value)} placeholder="例：夏に食べたいものドラフト" maxLength={100} required />
          </div>
          <div className="topic-copy-field">
            <label id="topic-copy-label" htmlFor="topic-copy-card">リストコピー</label>
            <button id="topic-copy-card" ref={copyCardRef} type="button" className="topic-copy-card" aria-labelledby="topic-copy-label topic-copy-value" aria-controls="topic-copy-picker" onClick={() => {
              returnFocus.current = 'card';
              onCopyOpenChange(true);
            }}>
              <span id="topic-copy-value">{copiedSourceCount > 0 ? `${copiedSourceCount}件 ` : '未選択'}</span>
              <span className="topic-copy-card__chevron" aria-hidden="true" />
            </button>
          </div>
          {copyNotice && <p className="topic-copy__notice" role="status">{copyNotice}</p>}
          <div>
            <div className="field-help-row">
              <label htmlFor="topic-candidates"><span className="required-mark" aria-hidden="true">*</span>候補の名前</label>
              <HelpButton label="候補の名前のヘルプ">1行に1つずつ、最大500項目まで入力できます。</HelpButton>
            </div>
            <textarea id="topic-candidates" ref={namesRef} value={names} onChange={event => setNames(event.target.value)} placeholder={'例：そうめん\nかき氷'} rows={6} required aria-describedby="candidate-count" />
            <p id="candidate-count" className="topic-help">候補 {candidateCount}項目</p>
            {candidateCount > 500 && <p className="topic-help" role="status">候補を500項目以下に減らしてください。</p>}
          </div>
          <div className="topic-visibility field-help-row">
            <label className="topic-visibility__label"><input type="checkbox" checked={isPublic} onChange={event => setIsPublic(event.target.checked)} />公開する</label>
            <HelpButton label="公開設定のヘルプ">
              <p>公開すると、このアプリを使う全員がリストを選べます。</p>
              <p>非公開のリストは作成したブラウザだけで選べます。このブラウザの保存データを削除すると選べなくなります。</p>
            </HelpButton>
          </div>
          {error && <p className="alert alert--error" role="alert">{error}</p>}
          <Button disabled={busy} type="submit">{busy ? '保存中…' : 'リストを保存'}</Button>
        </fieldset>
      </form>
      <PublicTopicCopy open={copyOpen} onCopy={({ sources, candidates }) => {
        setNames(candidates.join('\n'));
        setCopiedSourceCount(sources.length);
        const source = sources.length === 1 ? sources[0] : undefined;
        setCopyNotice(`${candidates.length}項目をコピーしました。`);
        setError(undefined);
        returnFocus.current = 'names';
        onCopyOpenChange(false);
      }} />
    </div>
  );
}
