import type { GameId } from '../../domain/game/game-id';
import type { LeaderboardTable } from '../../domain/leaderboard/leaderboard-table';

/** One row of a leaderboard, already ranked. */
export interface LeaderboardRow {
  readonly rank: number;
  readonly username: string;
  readonly score: number;
  /**
   * When the score was reached. For a `level-sum` table, the latest of the
   * player's level entries: the moment they reached that total.
   */
  readonly achievedAt: Date;
}

/** The place of one player in a table. */
export interface LeaderboardPosition {
  readonly rank: number;
  readonly score: number;
}

/**
 * Port: reads the rankings kept by `POST /scores`. Rows are ordered by score
 * (highest first) and, on a tie, by `achievedAt` (earliest first, RN-43);
 * exact ties share a rank (1, 1, 3).
 */
export interface ILeaderboardRepository {
  /** The first `limit` rows of the table. */
  top(
    gameId: GameId,
    table: LeaderboardTable,
    limit: number,
  ): Promise<readonly LeaderboardRow[]>;

  /** The player's place in the table, or `null` when they have no score. */
  positionOf(
    gameId: GameId,
    table: LeaderboardTable,
    userId: string,
  ): Promise<LeaderboardPosition | null>;
}
