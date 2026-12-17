import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DraftService, ServiceError } from './service.js';
import { SqliteRoomRepository } from './sqlite.js';
import type { Credentials } from '../shared/types.js';

async function votingFixture(service: DraftService): Promise<{
  host: Credentials;
  guest: Credentials;
  hostId: string;
  guestId: string;
}> {
  const host = await service.createRoom({ name: 'Host', names: 'A\nB', teamSize: 1 });
  const { inviteKey } = await service.getInvitation(host);
  const guest = await service.joinRoom(host.roomId, { name: 'Guest', inviteKey });
  const started = await service.startRoom(host);
  const [first, second] = started.candidates;
  await service.submitPick(host, { candidateId: first!.id, round: 1, attempt: 1 });
  const afterGuest = await service.submitPick(guest, { candidateId: second!.id, round: 1, attempt: 1 });
  assert.equal(afterGuest.status, 'voting');
  const hostId = afterGuest.members.find((member) => member.isHost)!.id;
  const guestId = afterGuest.members.find((member) => !member.isHost)!.id;
  return { host, guest, hostId, guestId };
}

test('voting gates public results, blocks self-votes, and reveals tallies on close', async () => {
  const repository = new SqliteRoomRepository(':memory:');
  try {
    const service = new DraftService(repository);

    const before = await service.createRoom({ name: 'Host', names: 'A\nB', teamSize: 1 });
    await assert.rejects(service.getResults(before.roomId), (error: unknown) =>
      error instanceof ServiceError && error.code === 'RESULTS_NOT_AVAILABLE');

    const { host, guest, hostId, guestId } = await votingFixture(service);

    // Public viewers can read results without credentials once voting is open.
    const anonToken = 'anon-viewer-token-123';
    const open = await service.getResults(host.roomId, anonToken);
    assert.equal(open.status, 'voting');
    assert.equal(open.totalVotes, 0);
    assert.equal(open.ownVote, undefined);
    assert.equal(open.voteCounts, undefined, 'tallies are hidden while voting is open');

    // A participant may vote for another team but not their own.
    await assert.rejects(service.voteAsMember(host, hostId), (error: unknown) =>
      error instanceof ServiceError && error.code === 'SELF_VOTE');
    await service.voteAsMember(host, guestId);

    // Anonymous viewers vote with a browser token.
    const anonResult = await service.voteAnon(host.roomId, anonToken, guestId);
    assert.equal(anonResult.ownVote, guestId);
    await service.voteAnon(host.roomId, 'another-anon-token-456', hostId);

    assert.equal((await service.getResults(host.roomId)).totalVotes, 3);

    // Host closes voting; tallies and ranking are now public.
    const closed = await service.closeVoting(host);
    assert.equal(closed.status, 'completed');
    const finalResults = await service.getResults(host.roomId, anonToken);
    assert.equal(finalResults.status, 'completed');
    assert.equal(finalResults.ownVote, guestId);
    const counts = new Map(finalResults.voteCounts!.map((entry) => [entry.memberId, entry.count]));
    assert.equal(counts.get(guestId), 2);
    assert.equal(counts.get(hostId), 1);

    // Voting is closed; further votes are rejected (domain ROOM_NOT_VOTING).
    await assert.rejects(service.voteAnon(host.roomId, anonToken, hostId), (error: unknown) =>
      (error as { code?: string }).code === 'ROOM_NOT_VOTING');
    await assert.rejects(service.voteAsMember(guest, hostId));
  } finally {
    repository.close();
  }
});
