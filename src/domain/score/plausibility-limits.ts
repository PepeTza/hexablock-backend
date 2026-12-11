import { SORT_SPEC_V1 } from '../level/sort-spec-v1-validator';

/**
 * Limits of the plausibility check (RN-39, api-contracts §5). They are
 * theoretical maxima derived from the scoring rules, deliberately loose: an
 * honest score must never be rejected, because the player is not told
 * (RN-43). When decision 8 changes a formula, only these numbers change.
 * The board size is not here: it is data, the cells of the level (Sort) or
 * of the configured board (Merge), passed to each check (#47).
 */

/** No human places or slides faster than one move every 100 ms. */
export const MIN_MS_PER_MOVE = 100;

/**
 * Hexa Lines (client `architecture.md` D-08): a move earns
 * `cells + 10·L²·(1 + 0.5·(S − 1))`. A piece has at most 5 cells and can
 * complete at most 15 lines, and the streak on move `m` is at most `m`, so
 * move `m` earns at most `5 + 1125·(m + 1)`.
 */
export const LINES_MAX_CELLS = 5;
export const LINES_STREAK_FACTOR = 1125;

/**
 * Hexa Merge (RN-28, RN-29): merging keeps the total value of the board and
 * every move adds a tile of at most 4. On a board of `B` cells, on move `m`
 * the board holds at most `4·(B + m)`, and the merges of one move cannot
 * produce more than that.
 */
export const MERGE_MAX_TILE = 4;

/**
 * Hexa Sort (RN-40, api-contracts §6): a cleared chip is worth 1 point,
 * times the goals of its cascade. On a level of `B` free cells, at most `B`
 * initial stacks plus one tray stack per move ever reach the board, each of
 * at most `SORT_MAX_CHIPS_PER_STACK` chips. A goal removes only the top run
 * (RN-23, client #283), so one cell can complete several goals in a
 * cascade; but every goal removes at least `SORT_GOAL_SIZE` chips, so a
 * cascade completes at most `chips / SORT_GOAL_SIZE` goals.
 *
 * `SORT_MAX_CHIPS_PER_STACK` is the tallest stack the level spec allows: an
 * initial stack holds at most `maxChips` chips, and a tray stack at most the
 * level's `tray.maxHeight`, itself at most `maxHeight` (api-contracts §6).
 */
export const SORT_MAX_CHIPS_PER_STACK = Math.max(
  SORT_SPEC_V1.maxChips,
  SORT_SPEC_V1.maxHeight,
);
/** The top run that completes a goal (RN-23, the client's `DEFAULT_CLEAR_AT`). */
export const SORT_GOAL_SIZE = 10;

/**
 * Hexa Fit (decision 8): the score of a solved level, as the client computes
 * it (client `completedFitScore`, #154): `max(100, 1000 − 20·extraMoves − 2·seconds)`.
 * Both repositories follow this formula and api-contracts §5; when decision
 * 8 changes it, change it here and the limit below follows.
 */
export const FIT_BASE_SCORE = 1000;
export const FIT_MIN_SCORE = 100;
export const FIT_EXTRA_MOVE_PENALTY = 20;
export const FIT_SECOND_PENALTY = 2;

export function fitScore(extraMoves: number, seconds: number): number {
  return Math.max(
    FIT_MIN_SCORE,
    FIT_BASE_SCORE -
      FIT_EXTRA_MOVE_PENALTY * extraMoves -
      FIT_SECOND_PENALTY * seconds,
  );
}

/** The best a level can be worth: solved with no extra move, in no time. */
export const FIT_MAX_SCORE = fitScore(0, 0);
