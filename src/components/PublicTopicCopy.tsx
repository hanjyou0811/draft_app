import { useEffect, useMemo, useState } from 'react';
import { combineTopicCandidates } from '../../domain/topicCandidates.js';
import type { SavedTopic } from '../../shared/types.js';
import { api, ApiError } from '../api.js';
import { Button } from './ui/Button.js';
import { HelpButton } from './ui/HelpButton.js';

export interface TopicCopyResult {
  readonly sources: readonly SavedTopic[];
  readonly candidates: readonly string[];
}

export function PublicTopicCopy({ open, onCopy }: {
  readonly open: boolean;
  readonly onCopy: (result: TopicCopyResult) => void;
}) {
  const [topics, setTopics] = useState<readonly SavedTopic[]>([]);
  const [sourceIds, setSourceIds] = useState<readonly string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const sources = useMemo(() => topics.filter(topic => sourceIds.includes(topic.id)), [topics, sourceIds]);
  const candidates = useMemo(() => combineTopicCandidates(sources.map(topic => topic.candidates), 'union'), [sources]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(undefined);
    void api.listTopics().then(savedTopics => {
      if (!active) return;
      const publicTopics = savedTopics.filter(topic => topic.isPublic);
      setTopics(publicTopics);
      setSourceIds(current => current.filter(id => publicTopics.some(topic => topic.id === id)));
    }).catch(cause => {
      if (active) setError(cause instanceof ApiError ? cause.message : '公開のリストを読み込めませんでした。');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, refresh]);

  return (
    <div className="topic-copy__picker" id="topic-copy-picker" inert={!open} hidden={!open}>
      {loading ? <p className="topic-help" role="status">公開のリストを読み込んでいます…</p>
        : error ? <div className="topic-list-message"><p className="alert alert--error" role="alert">{error}</p><button type="button" className="topic-text-button" onClick={() => setRefresh(value => value + 1)}>再読み込み</button></div>
        : topics.length === 0 ? <p className="topic-help">公開されているリストはまだありません。</p>
        : <>
          <div role="group" aria-labelledby="topic-copy-source-label">
            <div className="field-help-row topic-copy__help">
              <span id="topic-copy-source-label" className="topic-copy__source-label">コピー可能なリスト</span>
              <HelpButton label="候補のコピーのヘルプ">複数のリストを選べます。同じ候補名は1項目にまとめます。コピーすると入力済みの候補が置き換わり、その後も編集できます。</HelpButton>
            </div>
            <div className="topic-copy__list">
              {topics.map(topic => (
                <button
                  key={topic.id}
                  type="button"
                  className="topic-copy__option"
                  aria-pressed={sourceIds.includes(topic.id)}
                  onClick={() => setSourceIds(current => current.includes(topic.id)
                    ? current.filter(id => id !== topic.id)
                    : [...current, topic.id])}
                >
                  {topic.title}
                </button>
              ))}
            </div>
          </div>
          <div role="status">
            <p className="topic-help">リスト {sources.length}件から {candidates.length}項目をコピー</p>
            {candidates.length > 500 && <p className="topic-help">候補が500項目を超えています。コピー後、保存する前に500項目以下に減らしてください。</p>}
          </div>
          <Button type="button" variant="secondary" disabled={candidates.length === 0} onClick={() => {
            if (candidates.length === 0) return;
            onCopy({ sources, candidates });
          }}>候補をコピー</Button>
        </>}
    </div>
  );
}
