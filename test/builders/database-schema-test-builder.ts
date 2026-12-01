import { randomUUID } from 'node:crypto';

import type { Prisma, PrismaClient } from '@prisma/client';

type Transaction = Prisma.TransactionClient;
type Step = (tx: Transaction) => Promise<unknown>;
type EndlessGame = 'hexa_lines' | 'hexa_merge';

const ROLLBACK = new Error('rollback test data');
const UNIQUE_VIOLATION = { code: 'P2002' };
const FOREIGN_KEY_VIOLATION = { code: 'P2003' };

/** Levels use Hexa Fit; the schema treats Fit and Sort levels alike. */
const LEVEL_GAME = 'hexa_fit';

/**
 * Testing API (Builder, Clean Architecture Ch. 28) for the integrity rules of
 * the database schema (data-model §5 and §7): sets up players, levels, scores
 * and seed configs in ubiquitous language, hiding the Prisma inserts.
 *
 * `given...` and `when...` only record steps. A `then...` runs them inside a
 * transaction that is always rolled back, so the tests leave no rows behind.
 */
export class DatabaseSchemaTestBuilder {
  private readonly givens: Step[] = [];
  private action: Step | undefined;
  private playerId: string | undefined;
  private readonly levelIds: string[] = [];

  constructor(private readonly prisma: PrismaClient) {}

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
          order: 1_000_000 + Math.floor(Math.random() * 1_000_000_000),
          schemaVersion: 1,
          spec: {},
          publishedBy: this.player(),
        },
      });
      this.levelIds.push(level.id);
    });
    return this;
  }

  givenAnEndlessScoreOn(gameId: EndlessGame): this {
    this.givens.push(this.endlessScore(gameId));
    return this;
  }

  /** A score on the level of that position (the first one by default). */
  givenAScoreOnLevel(index = 0): this {
    this.givens.push(this.levelScore(index));
    return this;
  }

  /** The one game-wide seed config, created only if it does not exist yet. */
  givenTheSeedConfigOf(gameId: EndlessGame): this {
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

  whenThePlayerScoresAgainOn(gameId: EndlessGame): this {
    this.action = this.endlessScore(gameId);
    return this;
  }

  whenThePlayerScoresOnLevel(index: number): this {
    this.action = this.levelScore(index);
    return this;
  }

  whenAnotherSeedConfigIsAddedFor(gameId: EndlessGame): this {
    this.action = this.endlessSeedConfig(gameId);
    return this;
  }

  whenAnotherSeedConfigIsAddedOnTheLevel(): this {
    this.action = this.levelSeedConfig();
    return this;
  }

  whenTheLevelIsDeleted(): this {
    this.action = (tx) => tx.level.delete({ where: { id: this.levelAt(0) } });
    return this;
  }

  whenThePlayerIsDeleted(): this {
    this.action = (tx) => tx.user.delete({ where: { id: this.player() } });
    return this;
  }

  whenThePlayerSavesProgressOn(gameId: EndlessGame): this {
    this.action = (tx) =>
      tx.playerProgress.create({
        data: { userId: this.player(), gameId, bestScore: 0 },
      });
    return this;
  }

  // --- THEN ---

  /** The database refuses the action with a unique violation (P2002). */
  thenItIsRejectedAsADuplicate(): Promise<void> {
    return this.thenItFailsWith(UNIQUE_VIOLATION);
  }

  /** The database refuses the action with a foreign key violation (P2003). */
  thenItIsRejectedAsAForeignKeyViolation(): Promise<void> {
    return this.thenItFailsWith(FOREIGN_KEY_VIOLATION);
  }

  thenThePlayerHasLeaderboardEntries(expected: number): Promise<void> {
    return this.run(async (tx) => {
      await this.act(tx);
      const count = await tx.leaderboardEntry.count({
        where: { userId: this.player() },
      });
      expect(count).toBe(expected);
    });
  }

  /** The raw `game_id` stored for the player's progress. */
  thenTheStoredGameIdIs(expected: string): Promise<void> {
    return this.run(async (tx) => {
      await this.act(tx);
      const rows = await tx.$queryRaw<{ game_id: string }[]>`
        SELECT game_id::text FROM player_progress
        WHERE user_id = ${this.player()}::uuid`;
      expect(rows).toEqual([{ game_id: expected }]);
    });
  }

  // --- Steps shared by given and when ---

  private endlessScore(gameId: EndlessGame): Step {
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

  private endlessSeedConfig(gameId: EndlessGame): Step {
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

  private thenItFailsWith(error: { code: string }): Promise<void> {
    return this.run(async (tx) => {
      await expect(this.act(tx)).rejects.toMatchObject(error);
    });
  }

  private async act(tx: Transaction): Promise<unknown> {
    if (!this.action) {
      throw new Error('The scenario has no when... step');
    }
    return this.action(tx);
  }

  private async run(check: (tx: Transaction) => Promise<void>): Promise<void> {
    await expect(
      this.prisma.$transaction(async (tx) => {
        // Each run starts clean: ids of a rolled-back run no longer exist.
        this.playerId = undefined;
        this.levelIds.length = 0;
        for (const given of this.givens) {
          await given(tx);
        }
        await check(tx);
        throw ROLLBACK;
      }),
    ).rejects.toBe(ROLLBACK);
  }
}
