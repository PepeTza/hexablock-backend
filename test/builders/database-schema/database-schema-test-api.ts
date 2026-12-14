import { randomInt, randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '@prisma/client';

import { testDatabaseUrl } from '../../test-database-url';

type Transaction = Prisma.TransactionClient;
type Step = (tx: Transaction) => Promise<unknown>;
export type EndlessSchemaGame = 'hexa_lines' | 'hexa_merge';

const ROLLBACK = new Error('rollback test data');
const UNIQUE_VIOLATION = { code: 'P2002' };
const FOREIGN_KEY_VIOLATION = { code: 'P2003' };

/** Levels use Hexa Fit; the schema treats Fit and Sort levels alike. */
const LEVEL_GAME = 'hexa_fit';

const TABLES = [
  'leaderboard_entries',
  'level_progress',
  'levels',
  'player_progress',
  'score_submissions',
  'seed_configs',
  'users',
];

const PARTIAL_UNIQUE_INDEXES = [
  'leaderboard_per_game',
  'leaderboard_per_level',
  'seed_config_per_game',
  'seed_config_per_level',
];

/** Every foreign key, as `table.constraint`; none may cascade a delete. */
const FOREIGN_KEYS = [
  'board_configs.board_configs_updated_by_fkey',
  'leaderboard_entries.leaderboard_entries_level_id_fkey',
  'leaderboard_entries.leaderboard_entries_user_id_fkey',
  'level_progress.level_progress_level_id_fkey',
  'level_progress.level_progress_user_id_fkey',
  'levels.levels_published_by_fkey',
  'player_progress.player_progress_user_id_fkey',
  'score_submissions.score_submissions_level_id_fkey',
  'score_submissions.score_submissions_user_id_fkey',
  'seed_configs.seed_configs_level_id_fkey',
  'seed_configs.seed_configs_updated_by_fkey',
];

/** Owns the shared Prisma connection pool for the database-schema E2E suite. */
export class DatabaseSchemaConnection {
  readonly prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl }),
  });

  async close(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

/**
 * Testing API for the integrity rules of the database schema (data-model §5
 * and §7): sets up players, levels, scores and seed configs in ubiquitous
 * language, hiding Prisma inserts.
 *
 * `given...` only records steps. `when...` executes them inside a transaction
 * that always rolls back, capturing the outcome or error for synchronous
 * `then...` assertions.
 */
export class DatabaseSchemaTestAPI {
  private readonly givens: Step[] = [];
  private playerId: string | undefined;
  private readonly levelIds: string[] = [];
  private capturedError: unknown;
  private leaderboardEntryCount: number | undefined;
  private storedGameIds: { game_id: string }[] | undefined;
  private tables: string[] | undefined;
  private partialUniqueIndexes: string[] | undefined;
  private foreignKeys: { key: string; rule: string }[] | undefined;

  constructor(private readonly connection: DatabaseSchemaConnection) {}

  // --- GIVEN ---

  givenAPlayer(): this {
    this.givens.push(async (tx) => {
      const user = await tx.user.create({
        data: { username: `test-${randomUUID()}`, passwordHash: 'not-a-hash' },
      });
      this.playerId = user.id;
    });
    return this;
  }

  /** A level the player published; each call adds another one. */
  givenALevelPublishedByThePlayer(): this {
    this.givens.push(async (tx) => {
      const level = await tx.level.create({
        data: {
          gameId: LEVEL_GAME,
          // Random order, so it never clashes with a real level of the game.
          order: randomInt(1_000_000, 1_001_000_000),
          schemaVersion: 1,
          spec: {},
          publishedBy: this.player(),
        },
      });
      this.levelIds.push(level.id);
    });
    return this;
  }

  givenAnEndlessScoreOn(gameId: EndlessSchemaGame): this {
    this.givens.push(this.endlessScore(gameId));
    return this;
  }

  /** A score on the level of that position (the first one by default). */
  givenAScoreOnLevel(index = 0): this {
    this.givens.push(this.levelScore(index));
    return this;
  }

  /** The one game-wide seed config, created only if it does not exist yet. */
  givenTheSeedConfigOf(gameId: EndlessSchemaGame): this {
    this.givens.push(async (tx) => {
      const existing = await tx.seedConfig.findFirst({
        where: { gameId, levelId: null },
      });
      if (!existing) {
        await this.endlessSeedConfig(gameId)(tx);
      }
    });
    return this;
  }

  givenASeedConfigOnTheLevel(): this {
    this.givens.push(this.levelSeedConfig());
    return this;
  }

  // --- WHEN ---

  async whenMigrationsAreInspected(): Promise<this> {
    const prisma = this.connection.prisma;
    const tableRows = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
    this.tables = tableRows.map((row) => row.tablename);

    const indexRows = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public' AND indexdef LIKE '%WHERE%'`;
    this.partialUniqueIndexes = indexRows.map((row) => row.indexname).sort();

    this.foreignKeys = await prisma.$queryRaw<{ key: string; rule: string }[]>`
      SELECT tc.table_name || '.' || rc.constraint_name AS key,
             rc.delete_rule AS rule
      FROM information_schema.referential_constraints rc
      JOIN information_schema.table_constraints tc
        ON tc.constraint_name = rc.constraint_name
       AND tc.constraint_schema = rc.constraint_schema
      WHERE rc.constraint_schema = 'public'
      ORDER BY key`;
    return this;
  }

  async whenThePlayerScoresAgainOn(gameId: EndlessSchemaGame): Promise<this> {
    await this.runRolledBack(this.endlessScore(gameId));
    return this;
  }

  async whenThePlayerScoresOnLevel(index: number): Promise<this> {
    await this.runRolledBack(this.levelScore(index), async (tx) => {
      this.leaderboardEntryCount = await tx.leaderboardEntry.count({
        where: { userId: this.player() },
      });
    });
    return this;
  }

  async whenAnotherSeedConfigIsAddedFor(
    gameId: EndlessSchemaGame,
  ): Promise<this> {
    await this.runRolledBack(this.endlessSeedConfig(gameId));
    return this;
  }

  async whenAnotherSeedConfigIsAddedOnTheLevel(): Promise<this> {
    await this.runRolledBack(this.levelSeedConfig());
    return this;
  }

  async whenTheLevelIsDeleted(): Promise<this> {
    await this.runRolledBack((tx) =>
      tx.level.delete({ where: { id: this.levelAt(0) } }),
    );
    return this;
  }

  async whenThePlayerIsDeleted(): Promise<this> {
    await this.runRolledBack((tx) =>
      tx.user.delete({ where: { id: this.player() } }),
    );
    return this;
  }

  async whenThePlayerSavesProgressOn(gameId: EndlessSchemaGame): Promise<this> {
    await this.runRolledBack(
      (tx) =>
        tx.playerProgress.create({
          data: { userId: this.player(), gameId, bestScore: 0 },
        }),
      async (tx) => {
        this.storedGameIds = await tx.$queryRaw<{ game_id: string }[]>`
          SELECT game_id::text FROM player_progress
          WHERE user_id = ${this.player()}::uuid`;
      },
    );
    return this;
  }

  // --- THEN ---

  thenEveryDataModelTableExists(): this {
    expect(this.tables).toEqual(expect.arrayContaining(TABLES));
    return this;
  }

  thenTheFourPartialUniqueIndexesExist(): this {
    expect(this.partialUniqueIndexes).toEqual(PARTIAL_UNIQUE_INDEXES);
    return this;
  }

  thenEveryForeignKeyRestrictsDeletes(): this {
    expect(this.foreignKeys).toEqual(
      FOREIGN_KEYS.map((key) => ({ key, rule: 'RESTRICT' })),
    );
    return this;
  }

  /** The database refuses the action with a unique violation (P2002). */
  thenItIsRejectedAsADuplicate(): this {
    expect(this.capturedError).toMatchObject(UNIQUE_VIOLATION);
    return this;
  }

  /** The database refuses the action with a foreign key violation (P2003). */
  thenItIsRejectedAsAForeignKeyViolation(): this {
    expect(this.capturedError).toMatchObject(FOREIGN_KEY_VIOLATION);
    return this;
  }

  thenThePlayerHasLeaderboardEntries(expected: number): this {
    expect(this.capturedError).toBeUndefined();
    expect(this.leaderboardEntryCount).toBe(expected);
    return this;
  }

  /** The raw `game_id` stored for the player's progress. */
  thenTheStoredGameIdIs(expected: string): this {
    expect(this.capturedError).toBeUndefined();
    expect(this.storedGameIds).toEqual([{ game_id: expected }]);
    return this;
  }

  // --- Steps shared by given and when ---

  private endlessScore(gameId: EndlessSchemaGame): Step {
    return (tx) =>
      tx.leaderboardEntry.create({
        data: {
          userId: this.player(),
          gameId,
          bestScore: 100,
          achievedAt: new Date(),
        },
      });
  }

  private levelScore(index: number): Step {
    return (tx) =>
      tx.leaderboardEntry.create({
        data: {
          userId: this.player(),
          gameId: LEVEL_GAME,
          levelId: this.levelAt(index),
          bestScore: 500,
          achievedAt: new Date(),
        },
      });
  }

  private endlessSeedConfig(gameId: EndlessSchemaGame): Step {
    return (tx) =>
      tx.seedConfig.create({
        data: { gameId, mode: 'random', updatedBy: this.player() },
      });
  }

  private levelSeedConfig(): Step {
    return (tx) =>
      tx.seedConfig.create({
        data: {
          gameId: LEVEL_GAME,
          levelId: this.levelAt(0),
          mode: 'random',
          updatedBy: this.player(),
        },
      });
  }

  // --- Scenario state ---

  /** The player of `givenAPlayer()`; fails loudly if the step is missing. */
  private player(): string {
    if (this.playerId === undefined) {
      throw new Error('The scenario has no givenAPlayer() step');
    }
    return this.playerId;
  }

  /**
   * The level published at that position. Prisma drops an `undefined` field,
   * so a missing level would silently become an entry with no level.
   */
  private levelAt(index: number): string {
    const levelId = this.levelIds[index];
    if (levelId === undefined) {
      throw new Error(`The scenario has no level at position ${index}`);
    }
    return levelId;
  }

  // --- Runner ---

  private async runRolledBack(
    action: Step,
    capture?: (tx: Transaction) => Promise<void>,
  ): Promise<void> {
    this.capturedError = undefined;
    this.leaderboardEntryCount = undefined;
    this.storedGameIds = undefined;
    try {
      await this.connection.prisma.$transaction(async (tx) => {
        this.playerId = undefined;
        this.levelIds.length = 0;
        for (const given of this.givens) {
          await given(tx);
        }
        try {
          await action(tx);
          if (capture) {
            await capture(tx);
          }
        } catch (error) {
          this.capturedError = error;
        }
        throw ROLLBACK;
      });
    } catch (error) {
      if (error !== ROLLBACK) {
        throw error;
      }
    }
  }
}
