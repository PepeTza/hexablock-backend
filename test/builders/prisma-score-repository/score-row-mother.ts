import type { Prisma } from '@prisma/client';
import { A_STORED_USER_ID } from '../user/user-mother';

export const SCORE_PLAYER = A_STORED_USER_ID;
export const SCORE_SESSION = 'e3d1c2b4-0000-4000-8000-000000000001';
export const STORED_ENTRY_ID = 'entry-1';
export const EARLIER_SCORE_TIME = '2026-11-20T10:00:00Z';
export const DEFAULT_SCORE_TIME = '2026-11-23T12:00:00Z';
export const OLDER_SCORE_TIME = '2026-11-20T09:59:00Z';

export interface ScoreRowOptions {
  readonly score?: number;
  readonly finishedAt?: string;
}

export interface StoredLeaderboardRow {
  readonly id: string;
  readonly userId: string;
  readonly gameId: 'hexa_merge';
  readonly levelId: null;
  readonly bestScore: number;
  readonly achievedAt: Date;
}

/** Object Mother for the rows that the score repository reads from Prisma. */
export class ScoreRowMother {
  static aLeaderboardEntry(
    overrides: ScoreRowOptions = {},
  ): StoredLeaderboardRow {
    const { score, finishedAt } = ScoreRowMother.build(overrides);
    return {
      id: STORED_ENTRY_ID,
      userId: SCORE_PLAYER,
      gameId: 'hexa_merge',
      levelId: null,
      bestScore: score,
      achievedAt: finishedAt,
    };
  }

  static aSubmission(
    status: 'accepted' | 'rejected',
    overrides: ScoreRowOptions = {},
  ): Prisma.ScoreSubmissionUncheckedCreateInput {
    const { score, finishedAt } = ScoreRowMother.build(overrides);
    return {
      status,
      sessionId: SCORE_SESSION,
      userId: SCORE_PLAYER,
      gameId: 'hexa_merge',
      levelId: null,
      score,
      finishedAt,
      seed: 42n,
      moveCount: 10,
      durationMs: 60_000,
      rejectReason: status === 'rejected' ? 'too high' : null,
    };
  }

  private static build({
    score = 500,
    finishedAt = EARLIER_SCORE_TIME,
  }: ScoreRowOptions) {
    const date = new Date(finishedAt);
    if (
      !Number.isSafeInteger(score) ||
      score < 0 ||
      !Number.isFinite(date.getTime())
    ) {
      throw new Error(
        'The score row needs a nonnegative integer score and a valid timestamp',
      );
    }
    return { score, finishedAt: date };
  }
}
