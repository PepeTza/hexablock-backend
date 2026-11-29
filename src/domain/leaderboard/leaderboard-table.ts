import { type GameId, isLevelGame } from '../game/game-id';

/** How many rows a leaderboard shows (D-12). */
export const LEADERBOARD_SIZE = 50;

/**
 * Which ranking a leaderboard request reads (api-contracts §5):
 * - `game`: the one table of an endless game (Hexa Lines, Hexa Merge).
 * - `level`: the table of one level of a level game.
 * - `level-sum`: the global table of a level game, where each player's
 *   score is the sum of their best level scores (RN-34).
 */
export type LeaderboardTable =
  | { readonly kind: 'game' }
  | { readonly kind: 'level'; readonly levelId: string }
  | { readonly kind: 'level-sum' };

/**
 * The table a request for `gameId` and `levelId` reads, or `null` when a
 * `levelId` is sent for a game without levels. Derived from the game's
 * traits, never from its name.
 */
export function leaderboardTableOf(
  gameId: GameId,
  levelId: string | null,
): LeaderboardTable | null {
  if (!isLevelGame(gameId)) {
    return levelId === null ? { kind: 'game' } : null;
  }
  return levelId === null ? { kind: 'level-sum' } : { kind: 'level', levelId };
}
