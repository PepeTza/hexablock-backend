import { type GameId, isLevelGame } from '../game/game-id';
import { GAME_TRAITS } from '../game/game-traits';
import { MAX_SEED_VALUE } from '../seed/seed-config';
import { fail, ok, type Result } from '../shared/result';

/** What a finished game reports, before its rules are checked. */
export interface ScoreClaimProps {
  readonly gameId: GameId;
  /** Required in Hexa Fit and Hexa Sort; `null` in the endless games. */
  readonly levelId: string | null;
  readonly score: number;
  /** The seed of the game; `null` in Hexa Fit, which has no randomness. */
  readonly seed: number | null;
  readonly moveCount: number;
  readonly durationMs: number;
  readonly finishedAt: Date;
}

/** A claim that breaks a format rule of api-contracts §5. */
export class InvalidScoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidScoreError';
  }
}

/**
 * Entity: the score a player claims for one finished game (CU-13). It only
 * checks the rules that depend on the game; whether the score is plausible
 * is decided by an `IPlausibilityPolicy` (RN-39).
 */
export class ScoreClaim {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly score: number;
  readonly seed: number | null;
  readonly moveCount: number;
  readonly durationMs: number;
  readonly finishedAt: Date;

  private constructor(props: ScoreClaimProps) {
    this.gameId = props.gameId;
    this.levelId = props.levelId;
    this.score = props.score;
    this.seed = props.seed;
    this.moveCount = props.moveCount;
    this.durationMs = props.durationMs;
    this.finishedAt = props.finishedAt;
  }

  /** Builds a claim; the failure names the first broken rule. */
  static parse(props: ScoreClaimProps): Result<ScoreClaim> {
    for (const [field, value] of [
      ['score', props.score],
      ['moveCount', props.moveCount],
      ['durationMs', props.durationMs],
    ] as const) {
      if (!Number.isSafeInteger(value) || value < 0) {
        return fail(`${field} must be an integer of 0 or more`);
      }
    }
    if (isLevelGame(props.gameId) && props.levelId === null) {
      return fail(`levelId is required in ${props.gameId}`);
    }
    if (!isLevelGame(props.gameId) && props.levelId !== null) {
      return fail(`levelId must be null in ${props.gameId}`);
    }
    const { usesSeed } = GAME_TRAITS[props.gameId];
    if (!usesSeed && props.seed !== null) {
      return fail(`seed must be null in ${props.gameId}`);
    }
    if (usesSeed && props.seed === null) {
      return fail(`seed is required in ${props.gameId}`);
    }
    // The client's seeded random works on unsigned 32-bit integers, like the
    // seed config, so a seed outside them comes from no real game (#127).
    if (
      props.seed !== null &&
      (!Number.isInteger(props.seed) ||
        props.seed < 0 ||
        props.seed > MAX_SEED_VALUE)
    ) {
      return fail(`seed must be an integer from 0 to ${MAX_SEED_VALUE}`);
    }
    return ok(new ScoreClaim(props));
  }

  /**
   * For trusted input (stored data): throws `InvalidScoreError` naming the
   * broken rule. A claim sent by a player goes through `parse`.
   */
  static create(props: ScoreClaimProps): ScoreClaim {
    const result = ScoreClaim.parse(props);
    if (!result.ok) {
      throw new InvalidScoreError(result.error);
    }
    return result.value;
  }
}
