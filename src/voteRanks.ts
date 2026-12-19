import type { VoteCount } from '../shared/types.js';

export interface VoteRank {
  readonly rank: number;
  readonly count: number;
}

/** Ranks teams by votes, highest first; tied teams share a rank (1, 1, 3, …). */
export function rankVotes(voteCounts: readonly VoteCount[]): ReadonlyMap<string, VoteRank> {
  const ranks = new Map<string, VoteRank>();
  let rank = 0;
  let previous = Number.NaN;
  [...voteCounts]
    .sort((a, b) => b.count - a.count)
    .forEach((entry, index) => {
      if (entry.count !== previous) {
        rank = index + 1;
        previous = entry.count;
      }
      ranks.set(entry.memberId, { rank, count: entry.count });
    });
  return ranks;
}
