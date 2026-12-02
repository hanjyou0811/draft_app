import { useEffect, useMemo, useState } from 'react';
import { combineTopicCandidates, type TopicCombinationMode } from '../../domain/topicCandidates.js';
import type { SavedTopic } from '../../shared/types.js';
import { api, ApiError } from '../api.js';
import { Button } from './ui/Button.js';

export interface TopicCopyResult {
  readonly sources: readonly SavedTopic[];
  readonly candidates: readonly string[];
  readonly mode: TopicCombinationMode;
}

export function PublicTopicCopy({ onCopy }: { readonly onCopy: (result: TopicCopyResult) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [topics, setTopics] = useState<readonly SavedTopic[]>([]);
  const [sourceIds, setSourceIds] = useState<readonly string[]>([]);
  const [mode, setMode] = useState<TopicCombinationMode>('union');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const sources = useMemo(() => topics.filter(topic => sourceIds.includes(topic.id)), [topics, sourceIds]);
  const candidates = useMemo(() => combineTopicCandidates(sources.map(topic => topic.candidates), mode), [sources, mode]);

  useEffect(() => {
    if (!expanded) return;
    let active = true;
    setLoading(true);
    setError(undefined);
    void api.listTopics().then(savedTopics => {
      if (!active) return;
      const publicTopics = savedTopics.filter(topic => topic.isPublic);
      setTopics(publicTopics);
      setSourceIds(current => current.filter(id => publicTopics.some(topic => topic.id === id)));
    }).catch(cause => {
      if (active) setError(cause instanceof ApiError ? cause.message : '公開のお題を読み込めませんでした。');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [expanded, refresh]);

  return (
    <section className="topic-copy" aria-label="公開のお題から候補をコピー">
      <button type="button" className="topic-text-button" aria-expanded={expanded} aria-controls="topic-copy-picker" onClick={() => setExpanded(value => !value)}>公開のお題からコピー</button>
      {expanded && <div id="topic-copy-picker" className="topic-copy__picker">
        {loading ? <p className="topic-help" role="status">公開のお題を読み込んでいます…</p>
          : error ? <div className="topic-list-message"><p className="alert alert--error" role="alert">{error}</p><button type="button" className="topic-text-button" onClick={() => setRefresh(value => value + 1)}>再読み込み</button></div>
          : topics.length === 0 ? <p className="topic-help">公開されているお題はまだありません。</p>
          : <>
            <fieldset className="topic-copy__sources">
              <legend>コピー元のお題（複数選択可）</legend>
              <div className="topic-copy__list">
                {topics.map(topic => <label key={topic.id} className="topic-copy__option">
                  <input type="checkbox" checked={sourceIds.includes(topic.id)} onChange={event => {
                    const checked = event.target.checked;
                    setSourceIds(current => checked ? [...current, topic.id] : current.filter(id => id !== topic.id));
                  }} />
                  <span>{topic.title}</span>
                </label>)}
              </div>
            </fieldset>
            <fieldset className="topic-copy__modes" aria-describedby="topic-copy-mode-help">
              <legend>候補の組み合わせ方</legend>
              <label className="topic-copy__option"><input type="radio" name="topic-copy-mode" value="union" checked={mode === 'union'} onChange={() => setMode('union')} /><span>すべての候補</span></label>
              <label className="topic-copy__option"><input type="radio" name="topic-copy-mode" value="intersection" checked={mode === 'intersection'} onChange={() => setMode('intersection')} /><span>共通する候補</span></label>
            </fieldset>
            <p id="topic-copy-mode-help" className="topic-help">{mode === 'union' ? 'いずれかのお題に含まれる候補をまとめます。' : 'すべてのお題に共通する候補をまとめます。'}同じ候補名は1件にまとめます。</p>
            <div role="status">
              <p className="topic-help">選択したお題 {sources.length}件 · コピーする候補 {candidates.length}件</p>
              {sources.length > 0 && candidates.length === 0 && mode === 'intersection' && <p className="topic-help">選択したお題に共通する候補はありません。</p>}
              {candidates.length > 500 && <p className="topic-help">候補が500件を超えています。コピー後、保存する前に500件以下に減らしてください。</p>}
            </div>
            <p className="topic-help">現在の候補を置き換えます。コピー後に編集できます。</p>
            <Button type="button" variant="secondary" disabled={candidates.length === 0} onClick={() => {
              if (candidates.length > 0) onCopy({ sources, candidates, mode });
            }}>候補をコピー</Button>
          </>}
      </div>}
    </section>
  );
}
