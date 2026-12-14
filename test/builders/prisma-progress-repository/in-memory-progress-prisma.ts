import type { GameId, Prisma } from '@prisma/client';
import type { ProgressClient } from '../../../src/adapters/persistence/prisma-progress-repository';
import {
  PROGRESS_PLAYER,
  type ProgressGameRow,
  type ProgressLevelRow,
} from './progress-row-mother';

interface GameUpsert {
  readonly where: {
    readonly userId_gameId: {
      readonly userId: string;
      readonly gameId: GameId;
    };
  };
  readonly create: Pick<
    Prisma.PlayerProgressUncheckedCreateInput,
    'userId' | 'gameId' | 'bestScore'
  >;
  readonly update: { readonly bestScore: number };
}

interface LevelUpsert {
  readonly where: {
    readonly userId_levelId: {
      readonly userId: string;
      readonly levelId: string;
    };
  };
  readonly create: Omit<ProgressLevelRow, 'level'>;
  readonly update: Pick<ProgressLevelRow, 'bestScore' | 'stars'>;
}

/** Hand-written Prisma slice that stores game and level rows and enforces locking before reads. */
export class InMemoryProgressPrisma {
  private scopeLocked = false;
  private readUnderLock = false;
  private readonly games: ProgressGameRow[];
  private readonly levels: ProgressLevelRow[];
  private gameStored = false;
  private readonly replacedLevels = new Map<
    string,
    {
      readonly insert: LevelUpsert['create'];
      readonly update: LevelUpsert['update'];
    }
  >();

  constructor(
    games: readonly ProgressGameRow[],
    levels: readonly ProgressLevelRow[],
    private readonly savedAt: Date,
  ) {
    this.games = [...games];
    this.levels = [...levels];
  }

  client(): ProgressClient {
    // Only the generated client's promised delegates used by this adapter are needed.
    return {
      playerProgress: this.playerProgress,
      levelProgress: this.levelProgress,
      $transaction: (work: (tx: object) => Promise<unknown>) =>
        work({
          $executeRaw: (
            _query: TemplateStringsArray,
            userId: string,
            gameId: string,
          ) => {
            this.scopeLocked =
              userId === PROGRESS_PLAYER && gameId === 'hexa-fit';
            return Promise.resolve(1);
          },
          playerProgress: this.playerProgress,
          levelProgress: this.levelProgress,
        }),
    } as unknown as ProgressClient;
  }

  fitRows() {
    return {
      game: this.games.find((game) => game.gameId === 'hexa_fit'),
      levels: this.levels.filter((level) => level.level.gameId === 'hexa_fit'),
    };
  }

  storedARevision(): boolean {
    return this.gameStored || this.replacedLevels.size > 0;
  }

  storedLevelRevisions() {
    return [...this.replacedLevels.values()];
  }

  loadedTheGameUnderLock(): boolean {
    return this.readUnderLock;
  }

  private readonly playerProgress = {
    findMany: ({ where }: { where: { userId: string } }) =>
      Promise.resolve(
        this.games.filter((game) => game.userId === where.userId),
      ),
    findUnique: ({
      where: { userId_gameId: key },
    }: {
      where: GameUpsert['where'];
    }) => {
      if (!this.scopeLocked)
        throw new Error('Progress must be locked before it is read');
      this.readUnderLock = true;
      return Promise.resolve(
        this.games.find(
          (game) => game.userId === key.userId && game.gameId === key.gameId,
        ) ?? null,
      );
    },
    upsert: ({ where: { userId_gameId: key }, create, update }: GameUpsert) => {
      if (this.gameStored)
        throw new Error('The game row was already persisted in this sync');
      const index = this.games.findIndex(
        (game) => game.userId === key.userId && game.gameId === key.gameId,
      );
      const previous = this.games[index];
      const next =
        previous === undefined
          ? {
              ...create,
              bestScore: create.bestScore ?? 0,
              updatedAt: this.savedAt,
            }
          : { ...previous, ...update, updatedAt: this.savedAt };
      if (previous === undefined) this.games.push(next);
      else this.games[index] = next;
      this.gameStored = true;
      return Promise.resolve(next);
    },
  };

  private readonly levelProgress = {
    findMany: ({
      where,
    }: {
      where: { userId: string; level?: { gameId: GameId } };
    }) =>
      Promise.resolve(
        this.levels.filter(
          (level) =>
            level.userId === where.userId &&
            (where.level === undefined ||
              level.level.gameId === where.level.gameId),
        ),
      ),
    upsert: ({
      where: { userId_levelId: key },
      create,
      update,
    }: LevelUpsert) => {
      const index = this.levels.findIndex(
        (level) => level.userId === key.userId && level.levelId === key.levelId,
      );
      const previous = this.levels[index];
      if (previous === undefined)
        throw new Error(
          'The known level should be updated under its player and level key',
        );
      if (this.replacedLevels.has(key.levelId))
        throw new Error('The level row was already persisted in this sync');
      const next: ProgressLevelRow = { ...previous, ...update };
      this.replacedLevels.set(key.levelId, { insert: create, update });
      this.levels[index] = next;
      return Promise.resolve(next);
    },
  };
}
