import { type GameId, isLevelGame } from '../../../src/domain/game/game-id';
import { GAME_TRAITS } from '../../../src/domain/game/game-traits';
import type { ScoreClaimProps } from '../../../src/domain/score/score-claim';

const LEVEL_ID = '0a000000-0000-4000-8000-00000000000a';

/** What a test may say about a claim, in primitives. */
export interface ScoreClaimOverrides {
  readonly gameId?: GameId;
  /** Whether the claim names a level; by default only level games do. */
  readonly hasLevel?: boolean;
  readonly score?: number;
  readonly seed?: number | null;
  readonly moveCount?: number;
  readonly durationMs?: number;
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
    hasLevel = isLevelGame(gameId),
    score = 100,
    seed = GAME_TRAITS[gameId].usesSeed ? 1739201 : null,
    moveCount = 10,
    durationMs = 60_000,
  }: ScoreClaimOverrides & { gameId: GameId }): ScoreClaimProps {
    return {
      gameId,
      levelId: hasLevel ? LEVEL_ID : null,
      score,
      seed,
      moveCount,
      durationMs,
      finishedAt: new Date('2026-11-23T12:00:00Z'),
    };
  }
}
