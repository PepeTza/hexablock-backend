import type { GameId } from '../game/game-id';
import { fail, ok, type Result } from '../shared/result';

/** The radius every board has until the admin configures another (#47). */
export const STANDARD_BOARD_RADIUS = 2;

/**
 * Allowed radii of a configurable board: 2 is the board the project
 * statement requires, and 6 (127 cells) is already large for a phone
 * (api-contracts §8).
 */
export const MIN_BOARD_RADIUS = 2;
export const MAX_BOARD_RADIUS = 6;

/** The games whose board size the admin configures (#47). */
export const BOARD_CONFIG_GAMES = ['hexa-merge'] as const;
export type BoardConfigGameId = (typeof BOARD_CONFIG_GAMES)[number];

/** Whether the admin configures the board size of `gameId`. */
export function hasBoardConfig(gameId: GameId): gameId is BoardConfigGameId {
  return BOARD_CONFIG_GAMES.some((game) => game === gameId);
}

/** Cells of the hexagon of `radius` around `(0, 0)`: `3·r·(r + 1) + 1`. */
export function cellsOfRadius(radius: number): number {
  return 3 * radius * (radius + 1) + 1;
}

/**
 * Value Object: the board size of an endless game, set by the admin and
 * read by the app and by the plausibility check (#47), so a new size needs
 * no code change. The field is private so a plain object of the same shape
 * does not type-check as a `BoardConfig`.
 */
export class BoardConfig {
  private constructor(private readonly _radius: number) {}

  get radius(): number {
    return this._radius;
  }

  /** The cells of the board. */
  get cells(): number {
    return cellsOfRadius(this._radius);
  }

  /** The board of radius 2, used while the admin never configured one. */
  static standard(): BoardConfig {
    return new BoardConfig(STANDARD_BOARD_RADIUS);
  }

  /**
   * Checks input from outside (a request): an integer radius from
   * MIN_BOARD_RADIUS to MAX_BOARD_RADIUS. The failure names the broken rule.
   */
  static parse(radius: unknown): Result<BoardConfig> {
    return typeof radius === 'number' &&
      Number.isSafeInteger(radius) &&
      radius >= MIN_BOARD_RADIUS &&
      radius <= MAX_BOARD_RADIUS
      ? ok(new BoardConfig(radius))
      : fail(
          `radius must be an integer from ${MIN_BOARD_RADIUS} to ${MAX_BOARD_RADIUS}`,
        );
  }

  /**
   * For trusted input (stored data): a broken rule there is a bug or
   * corrupt data, so it throws. Input from outside goes through `parse`.
   */
  static create(radius: unknown): BoardConfig {
    const config = BoardConfig.parse(radius);
    if (!config.ok) {
      throw new Error(config.error);
    }
    return config.value;
  }
}
