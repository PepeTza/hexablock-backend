import type {
  LeaderboardPosition,
  LeaderboardRow,
} from '../../src/application/ports/leaderboard-repository';

/** The moment every row was achieved unless a test names another. */
const DEFAULT_ACHIEVED_AT = new Date('2026-11-20T12:00:00.000Z');

/**
 * Object Mother (Testing API): the rows of a leaderboard in the states the
 * tests name, so a new field of a row changes only this file.
 */
export class LeaderboardEntryMother {
  /** A row of the top. */
  static ranked(
    rank: number,
    username: string,
    score: number,
    achievedAt: Date = DEFAULT_ACHIEVED_AT,
  ): LeaderboardRow {
    return { rank, username, score, achievedAt };
  }

  /** The place of the player who asks, in one table. */
  static myPosition(rank: number, score: number): LeaderboardPosition {
    return { rank, score };
  }
}
