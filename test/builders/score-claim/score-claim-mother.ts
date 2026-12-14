import type { GameId } from '../../../src/domain/game/game-id';
import type { ScoreClaimProps } from '../../../src/domain/score/score-claim';

export type ScoreLevelName = 'A' | 'B';

const LEVEL_IDS: Readonly<Record<ScoreLevelName, string>> = {
  A: '0a000000-0000-4000-8000-00000000000a',
  B: '0b000000-0000-4000-8000-00000000000b',
};
const SEED = 1739201;

/**
 * The format each game's claim follows by default, written out by hand on
 * purpose: reading the production traits here would let a traits mutant
 * change the Mother too, and the test would no longer catch it.
 */
const DEFAULT_FORMAT: Readonly<
  Record<GameId, { readonly hasLevel: boolean; readonly seed: number | null }>
> = {
  'hexa-lines': { hasLevel: false, seed: SEED },
  'hexa-merge': { hasLevel: false, seed: SEED },
  'hexa-sort': { hasLevel: true, seed: SEED },
  'hexa-fit': { hasLevel: true, seed: null },
};

/** What a test may say about a claim, in primitives. */
export interface ScoreClaimOverrides {
  readonly gameId?: GameId;
  /** Whether the claim names a level; by default only level games do. */
  readonly hasLevel?: boolean;
  readonly level?: ScoreLevelName;
  readonly score?: number;
  readonly seed?: number | null;
  readonly moveCount?: number;
  readonly durationMs?: number;
  /** ISO timestamp used for the time-window conditions. */
  readonly finishedAt?: string;
}

/**
 * Object Mother: the score a finished game claims (CU-13), as the raw props
 * `ScoreClaim` checks. By default it follows its game's format (a level in
 * level games, a seed when the game uses one); an override may break that
 * format on purpose, because the domain, not the Mother, decides.
 */
export class ScoreClaimMother {
  /** 100 points in 10 moves and one minute, Hexa Lines by default. */
  static aClaim(overrides: ScoreClaimOverrides = {}): ScoreClaimProps {
    return ScoreClaimMother.build({ gameId: 'hexa-lines', ...overrides });
  }

  private static build({
    gameId,
    hasLevel = DEFAULT_FORMAT[gameId].hasLevel,
    level = 'A',
    score = 100,
    seed = DEFAULT_FORMAT[gameId].seed,
    moveCount = 10,
    durationMs = 60_000,
    finishedAt = '2026-11-23T12:00:00Z',
  }: ScoreClaimOverrides & { gameId: GameId }): ScoreClaimProps {
    return {
      gameId,
      levelId: hasLevel ? LEVEL_IDS[level] : null,
      score,
      seed,
      moveCount,
      durationMs,
      finishedAt: new Date(finishedAt),
    };
  }
}
