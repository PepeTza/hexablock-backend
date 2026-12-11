import type { GameId } from '../game/game-id';
import {
  FIT_MAX_SCORE,
  LINES_MAX_CELLS,
  LINES_STREAK_FACTOR,
  MERGE_MAX_TILE,
  MIN_MS_PER_MOVE,
  SORT_GOAL_SIZE,
  SORT_MAX_CHIPS_PER_STACK,
} from './plausibility-limits';
import type { ScoreClaim } from './score-claim';

/**
 * Strategy: decides whether a claimed score could be reached in its game
 * (RN-39), on a board of `boardCells` cells. The board size is data (#47):
 * the cells of the level or of the configured board, never sent by the
 * client. Returns why it could not, or `null` when it is plausible.
 */
export interface IPlausibilityPolicy {
  check(claim: ScoreClaim, boardCells: number): string | null;
}

/**
 * Template Method: every game shares the time and zero-move checks; each
 * subclass only says the highest score reachable in `moves` moves.
 */
abstract class BoundedScorePolicy implements IPlausibilityPolicy {
  check(claim: ScoreClaim, boardCells: number): string | null {
    if (claim.durationMs < claim.moveCount * MIN_MS_PER_MOVE) {
      return `under ${MIN_MS_PER_MOVE} ms per move`;
    }
    const max =
      claim.moveCount === 0 ? 0 : this.maxScore(claim.moveCount, boardCells);
    if (claim.score > max) {
      return `score above ${max} for ${claim.moveCount} moves`;
    }
    return null;
  }

  protected abstract maxScore(moves: number, boardCells: number): number;
}

/** Sum of the integers from 1 to `n`. */
function triangle(n: number): number {
  return (n * (n + 1)) / 2;
}

/**
 * Hexa Lines: the D-08 bound per move, added up over every move. It does
 * not depend on the board: a piece completes at most 15 lines anywhere.
 */
export class LinesPlausibility extends BoundedScorePolicy {
  protected maxScore(moves: number): number {
    return (
      LINES_MAX_CELLS * moves + LINES_STREAK_FACTOR * (triangle(moves) + moves)
    );
  }
}

/** Hexa Merge: on move `m` merges produce at most the board's total value. */
export class MergePlausibility extends BoundedScorePolicy {
  protected maxScore(moves: number, boardCells: number): number {
    return MERGE_MAX_TILE * (boardCells * moves + triangle(moves));
  }
}

/**
 * Hexa Sort: every chip that reaches the board, times the most goals one
 * cascade can complete with them (each goal removes at least a goal size).
 */
export class SortPlausibility extends BoundedScorePolicy {
  protected maxScore(moves: number, boardCells: number): number {
    const chips = SORT_MAX_CHIPS_PER_STACK * (boardCells + moves);
    return chips * Math.floor(chips / SORT_GOAL_SIZE);
  }
}

/** Hexa Fit: a level is worth at most the top of its formula. */
export class FitPlausibility extends BoundedScorePolicy {
  protected maxScore(): number {
    return FIT_MAX_SCORE;
  }
}

/**
 * The plausibility strategy of every game, built in the composition root
 * (`ScoresModule`) and injected, like the level spec validators (DIP). A
 * `Record` over every `GameId`, so a new game needs its policy to compile.
 */
export class PlausibilityPolicies {
  constructor(
    private readonly byGame: Readonly<Record<GameId, IPlausibilityPolicy>>,
  ) {}

  /** The plausibility strategy of a game. */
  for(gameId: GameId): IPlausibilityPolicy {
    return this.byGame[gameId];
  }
}
