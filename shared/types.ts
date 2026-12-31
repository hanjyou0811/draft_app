export type RoomStatus = 'waiting' | 'drafting' | 'voting' | 'completed';

export interface RoundKey {
  readonly round: number;
  readonly attempt: number;
}

export interface Candidate {
  readonly id: string;
  readonly name: string;
}

export interface Member {
  readonly id: string;
  readonly name: string;
  readonly isHost: boolean;
  readonly tokenHash: string;
  readonly picks: readonly string[];
}

export interface Submission extends RoundKey {
  readonly memberId: string;
  readonly candidateId: string;
}

export interface Outcome extends RoundKey {
  readonly candidateId: string;
  readonly memberIds: readonly string[];
  readonly winnerId: string;
}

/**
 * One voter's single pick of the team they rate highest.
 * `voterId` is an opaque, prefixed key: `m:<memberId>` for participants,
 * `a:<hash>` for anonymous public voters. `targetMemberId` is the team owner.
 */
export interface Vote {
  readonly voterId: string;
  readonly targetMemberId: string;
}

export interface VoteCount {
  readonly memberId: string;
  readonly count: number;
}

export interface Room {
  /** Server-only invitation verifier. Never included in RoomView. */
  readonly invitation?: { readonly nonce: string; readonly keyHash: string };
  readonly topic?: string;
  readonly id: string;
  readonly status: RoomStatus;
  readonly teamSize: number;
  readonly round: number;
  readonly attempt: number;
  readonly version: number;
  readonly candidates: readonly Candidate[];
  readonly members: readonly Member[];
  readonly submissions: readonly Submission[];
  readonly history: readonly Outcome[];
  readonly votes: readonly Vote[];
}

export interface CandidateInput {
  id: string;
  name: string;
}

export interface MemberInput {
  id: string;
  name: string;
  tokenHash: string;
}

export interface CreateRoomInput {
  readonly topic?: string;
  id: string;
  host: MemberInput;
  candidates: CandidateInput[];
  teamSize: number;
}

export interface PublicMember {
  readonly id: string;
  readonly name: string;
  readonly isHost: boolean;
  readonly picks: readonly string[];
  readonly submitted: boolean;
}

export interface ActiveSubmission extends RoundKey {
  readonly candidateId: string;
}

export interface RoomView {
  readonly topic?: string;
  readonly id: string;
  readonly status: RoomStatus;
  readonly teamSize: number;
  readonly round: number;
  readonly attempt: number;
  readonly version: number;
  readonly ownMemberId: string;
  readonly candidates: readonly Candidate[];
  readonly members: readonly PublicMember[];
  readonly ownSubmission?: ActiveSubmission;
  readonly eligibleMemberIds: readonly string[];
  readonly history: readonly Outcome[];
  /** Total number of votes cast so far (across both voting and completed). */
  readonly totalVotes: number;
  /** The team this viewer voted for, if any. */
  readonly ownVote?: string;
  /** Per-team vote tallies. Present only once voting is closed (`completed`). */
  readonly voteCounts?: readonly VoteCount[];
}

/** Public, credential-free view of a room's results once voting has opened. */
export interface ResultsView {
  readonly topic?: string;
  readonly id: string;
  readonly status: Extract<RoomStatus, 'voting' | 'completed'>;
  readonly teamSize: number;
  readonly version: number;
  readonly candidates: readonly Candidate[];
  readonly members: readonly {
    readonly id: string;
    readonly name: string;
    readonly isHost: boolean;
    readonly picks: readonly string[];
  }[];
  readonly history: readonly Outcome[];
  readonly totalVotes: number;
  readonly ownVote?: string;
  readonly voteCounts?: readonly VoteCount[];
}

export interface Credentials {
  readonly roomId: string;
  readonly token: string;
}

/** Reusable topic visible to the caller; never includes the owner credential/hash. */
export interface SavedTopic {
  readonly id: string;
  readonly title: string;
  readonly candidates: readonly string[];
  readonly isPublic: boolean;
  readonly createdAt: string;
  readonly isOwner: boolean;
}

export interface InvitationLink {
  readonly inviteKey: string;
}
