import type { GameId as GameIdColumn } from '@prisma/client';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { A_STORED_USER_ID } from '../user/user-mother';

export const PROGRESS_PLAYER = A_STORED_USER_ID;
export const SAVED_PROGRESS_AT = '2026-11-22T10:00:00Z';

export interface ProgressGameRow {
  readonly userId: string;
  readonly gameId: GameIdColumn;
  readonly bestScore: number;
  readonly updatedAt: Date;
}

export interface ProgressLevelRow {
  readonly userId: string;
  readonly levelId: string;
  readonly bestScore: number;
  readonly stars: number | null;
  readonly level: { readonly gameId: GameIdColumn };
}

interface ProgressRowOptions {
  readonly score?: number;
  readonly stars?: number;
  readonly updatedAt?: string;
}

/** Object Mother for persisted progress games and levels across variants. */
export class ProgressRowMother {
  static aFitGame(overrides: ProgressRowOptions = {}): ProgressGameRow {
    const { score, updatedAt } = ProgressRowMother.build({
      score: 0,
      ...overrides,
    });
    return {
      userId: PROGRESS_PLAYER,
      gameId: 'hexa_fit',
      bestScore: score,
      updatedAt,
    };
  }

  static aLinesGame(overrides: ProgressRowOptions = {}): ProgressGameRow {
    const { score, updatedAt } = ProgressRowMother.build({
      score: 700,
      ...overrides,
    });
    return {
      userId: PROGRESS_PLAYER,
      gameId: 'hexa_lines',
      bestScore: score,
      updatedAt,
    };
  }

  static aFitLevel(overrides: ProgressRowOptions = {}): ProgressLevelRow {
    const { score, stars } = ProgressRowMother.build(overrides);
    return {
      userId: PROGRESS_PLAYER,
      level: { gameId: 'hexa_fit' },
      ...PlayerProgressMother.level({ level: 'A', bestScore: score, stars }),
    };
  }

  private static build({
    score = 1800,
    stars = 2,
    updatedAt = '2026-11-20T10:00:00Z',
  }: ProgressRowOptions) {
    const date = new Date(updatedAt);
    if (
      !Number.isSafeInteger(score) ||
      score < 0 ||
      !Number.isInteger(stars) ||
      stars < 0 ||
      stars > 3 ||
      !Number.isFinite(date.getTime())
    ) {
      throw new Error(
        'The progress row needs a valid score, stars, and timestamp',
      );
    }
    return { score, stars, updatedAt: date };
  }
}
