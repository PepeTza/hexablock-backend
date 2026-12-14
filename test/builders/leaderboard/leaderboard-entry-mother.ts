import type {
  LeaderboardPosition,
  LeaderboardRow,
} from '../../../src/application/ports/leaderboard-repository';

interface EntryData {
  readonly rank: number;
  readonly username: string;
  readonly score: number;
  readonly achievedAt?: string;
}

/** Object Mother for leaderboard rows and viewer positions. */
export class LeaderboardEntryMother {
  static ranked(overrides: Partial<EntryData> = {}): LeaderboardRow {
    return LeaderboardEntryMother.build({
      rank: 1,
      username: 'player',
      score: 1000,
      ...overrides,
    });
  }

  static aPosition(rank: number, score: number): LeaderboardPosition {
    return LeaderboardEntryMother.build({ rank, score });
  }

  private static build(data: EntryData): LeaderboardRow;
  private static build(data: {
    rank: number;
    score: number;
  }): LeaderboardPosition;
  private static build(
    data: EntryData | { rank: number; score: number },
  ): LeaderboardRow | LeaderboardPosition {
    if (
      !Number.isSafeInteger(data.rank) ||
      data.rank < 1 ||
      !Number.isSafeInteger(data.score) ||
      data.score < 0
    ) {
      throw new Error(
        'A leaderboard result needs a positive rank and nonnegative score',
      );
    }
    if ('username' in data) {
      const {
        rank,
        username,
        score,
        achievedAt = '2026-11-20T12:00:00.000Z',
      } = data;
      const date = new Date(achievedAt);
      if (!username.trim() || !Number.isFinite(date.getTime())) {
        throw new Error(
          'A leaderboard row needs a username and achievement date',
        );
      }
      return { rank, username, score, achievedAt: date };
    }
    return { rank: data.rank, score: data.score };
  }
}
