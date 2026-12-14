import type { ScoreClaim } from '../../domain/score/score-claim';

/** Where an accepted score left the player (api-contracts §5). */
export interface ScoreOutcome {
  /**
   * On the first answer, `true` when this score became the player's best (an
   * equal score that finished earlier moves the entry's date back but stays
   * `false`). On a replay of the same `sessionId`, `true` when the entry
   * still holds this result (api-contracts §5).
   */
  readonly personalBest: boolean;
  /** The player's position in that table, starting at 1. */
  readonly rank: number;
}

/** A submission already stored under a `sessionId`. */
export type StoredSubmission =
  | { readonly userId: string; readonly status: 'rejected' }
  | {
      readonly userId: string;
      readonly status: 'accepted';
      readonly outcome: ScoreOutcome;
    };

/**
 * Port: the log of score submissions and the leaderboard entries they feed
 * (RN-39, RN-43). Every submission is stored, accepted or not.
 */
export interface IScoreRepository {
  /** The submission stored under `sessionId`, or `null` if it is new. */
  findBySession(sessionId: string): Promise<StoredSubmission | null>;

  /** Logs an implausible submission; it never reaches the leaderboard. */
  recordRejected(
    userId: string,
    sessionId: string,
    claim: ScoreClaim,
    reason: string,
  ): Promise<void>;

  /**
   * Stores an accepted submission and, in the same transaction, creates the
   * player's entry or updates it when the score beats it, or when it equals it and finished
   * earlier (`ranksAbove`, RN-43). Returns `null` when the
   * `sessionId` was stored meanwhile by a concurrent request.
   */
  recordAccepted(
    userId: string,
    sessionId: string,
    claim: ScoreClaim,
  ): Promise<ScoreOutcome | null>;
}
