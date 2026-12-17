import { usePublicResults } from '../usePublicResults.js';
import { RoomLoading } from './RoomLoading.js';
import { VotingPanel } from './VotingPanel.js';
import '../room-workspace.css';

export function PublicResults({ roomId }: { readonly roomId: string }) {
  const controller = usePublicResults(roomId);

  if (controller.phase === 'notfound') {
    return (
      <main className="center-card">
        <section className="paper-card">
          <h1>会議が見つかりません</h1>
          <p>このリンクの会議は存在しないか、削除された可能性があります。</p>
          <a href="/">新しい会議を作る</a>
        </section>
      </main>
    );
  }

  if (controller.phase === 'unavailable') {
    return (
      <main className="center-card">
        <section className="paper-card">
          <h1>まだ結果は公開されていません</h1>
          <p>ドラフトの指名が終わり、投票が始まるとこのページで結果を見て投票できます。参加する場合は主催者から招待リンクを受け取ってください。</p>
          <a href="/">トップに戻る</a>
        </section>
      </main>
    );
  }

  if (controller.phase === 'loading' || controller.results === undefined) {
    return <RoomLoading message="結果を読み込んでいます…" />;
  }

  const results = controller.results;
  const completed = results.status === 'completed';

  return (
    <main className="room-workspace draft-workspace">
      <header className="room-header">
        <a className="room-brand" href="/" aria-label="ドラフト トップ">ドラフト</a>
        <div className="room-header__topic">
          <p className="room-topic" title={results.topic || 'ドラフト会議'}>{results.topic ? `お題 : ${results.topic}` : 'ドラフト会議'}</p>
        </div>
      </header>
      {controller.message && (
        <div className="global-message" role="alert">
          <span>{controller.message}</span>
          <button type="button" onClick={controller.clearMessage} aria-label="メッセージを閉じる">×</button>
        </div>
      )}
      <div className="draft-content draft-content--completed">
        <section className="draft-board" aria-labelledby="draft-title">
          <div className="draft-board__heading">
            <h1 id="draft-title" className={completed ? undefined : 'draft-heading--voting'}>{completed ? 'ドラフト完了' : '投票受付中'}</h1>
            <p>各チームのドラフト結果{completed ? 'と順位' : 'を見て投票できます'}</p>
          </div>
          <VotingPanel
            status={completed ? 'completed' : 'voting'}
            teamSize={results.teamSize}
            candidates={results.candidates}
            members={results.members}
            totalVotes={results.totalVotes}
            {...(results.ownVote === undefined ? {} : { ownVote: results.ownVote })}
            {...(results.voteCounts === undefined ? {} : { voteCounts: results.voteCounts })}
            isHost={false}
            busy={controller.busy}
            onVote={(targetMemberId) => void controller.vote(targetMemberId)}
          />
        </section>
      </div>
    </main>
  );
}
