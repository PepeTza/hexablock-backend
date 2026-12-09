import { Prisma, type PrismaClient } from '@prisma/client';

import type {
  ILeaderboardRepository,
  LeaderboardPosition,
  LeaderboardRow,
} from '../../application/ports/leaderboard-repository';
import type { GameId } from '../../domain/game/game-id';
import type { LeaderboardTable } from '../../domain/leaderboard/leaderboard-table';

/**
 * Adapter: reads the rankings from `leaderboard_entries` with one SQL query
 * per call. `RANK()` (a window function, PostgreSQL docs §3.5) numbers the
 * rows ordered by score and then by `achieved_at`, so exact ties share a
 * rank (1, 1, 3), like `POST /scores` counts it.
 *
 * The global table of a level game is not stored (data-model §4): it adds
 * each player's best level scores (RN-34) and takes the latest of their
 * `achieved_at`, the moment they reached that total (RN-43).
 */
export class PrismaLeaderboardRepository implements ILeaderboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async top(
    gameId: GameId,
    table: LeaderboardTable,
    limit: number,
  ): Promise<readonly LeaderboardRow[]> {
    const rows = await this.prisma.$queryRaw<unknown[]>`
      WITH ranked AS (${rankedScores(gameId, table)})
      SELECT ranked.rank, users.username, ranked.score, ranked.achieved_at
      FROM ranked JOIN users ON users.id = ranked.user_id
      ORDER BY ranked.rank, users.username
      LIMIT ${limit}`;
    return rows.map(toRow);
  }

  async positionOf(
    gameId: GameId,
    table: LeaderboardTable,
    userId: string,
  ): Promise<LeaderboardPosition | null> {
    const rows = await this.prisma.$queryRaw<unknown[]>`
      WITH ranked AS (${rankedScores(gameId, table)})
      SELECT ranked.rank, ranked.score
      FROM ranked
      WHERE ranked.user_id = ${userId}::uuid`;
    const [row] = rows;
    return row === undefined ? null : toPosition(row);
  }
}

/**
 * Every player of the table with their score, time and rank. The order is
 * the query form of `ranksAbove` in `LeaderboardEntry` (RN-43), which it
 * must keep matching; equal score and time share the rank.
 */
function rankedScores(gameId: GameId, table: LeaderboardTable): Prisma.Sql {
  return Prisma.sql`
    SELECT scores.user_id, scores.score, scores.achieved_at,
      RANK() OVER (ORDER BY scores.score DESC, scores.achieved_at ASC) AS rank
    FROM (${scoresOf(gameId, table)}) AS scores`;
}

/** One row per player: the score that table ranks them by. */
function scoresOf(gameId: GameId, table: LeaderboardTable): Prisma.Sql {
  // The column is the `game_id` enum, so the text parameter is cast to it.
  const game = Prisma.sql`game_id = ${gameId}::game_id`;
  switch (table.kind) {
    case 'game':
      return Prisma.sql`
        SELECT user_id, best_score AS score, achieved_at
        FROM leaderboard_entries
        WHERE ${game} AND level_id IS NULL`;
    case 'level':
      return Prisma.sql`
        SELECT user_id, best_score AS score, achieved_at
        FROM leaderboard_entries
        WHERE ${game} AND level_id = ${table.levelId}::uuid`;
    case 'level-sum':
      return Prisma.sql`
        SELECT user_id, SUM(best_score) AS score, MAX(achieved_at) AS achieved_at
        FROM leaderboard_entries
        WHERE ${game} AND level_id IS NOT NULL
        GROUP BY user_id`;
  }
}

function toRow(row: unknown): LeaderboardRow {
  return {
    rank: numberField(row, 'rank'),
    username: stringField(row, 'username'),
    score: numberField(row, 'score'),
    achievedAt: dateField(row, 'achieved_at'),
  };
}

function toPosition(row: unknown): LeaderboardPosition {
  return { rank: numberField(row, 'rank'), score: numberField(row, 'score') };
}

// `$queryRaw` returns untyped rows: each field is checked, never cast.
// `RANK()` and `SUM()` come back as `bigint`; scores fit in a `number`.

function fieldOf(row: unknown, name: string): unknown {
  if (typeof row !== 'object' || row === null || !(name in row)) {
    throw new Error(`Leaderboard row without ${name}`);
  }
  return Object.getOwnPropertyDescriptor(row, name)?.value;
}

function numberField(row: unknown, name: string): number {
  const value = fieldOf(row, name);
  if (typeof value === 'bigint' || typeof value === 'number') {
    return Number(value);
  }
  throw new Error(`Leaderboard ${name} is not a number`);
}

function stringField(row: unknown, name: string): string {
  const value = fieldOf(row, name);
  if (typeof value !== 'string') {
    throw new Error(`Leaderboard ${name} is not a string`);
  }
  return value;
}

function dateField(row: unknown, name: string): Date {
  const value = fieldOf(row, name);
  if (!(value instanceof Date)) {
    throw new Error(`Leaderboard ${name} is not a date`);
  }
  return value;
}
