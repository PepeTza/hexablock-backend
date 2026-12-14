import type { Prisma } from '@prisma/client';
import {
  PrismaLevelRepository,
  type LevelClient,
} from '../../../src/adapters/persistence/prisma-level-repository';

const SORT_LEVEL = 'level-1';
const OTHER_LEVEL = 'level-2';

class InMemoryLevelDelegate {
  readonly level = {
    id: SORT_LEVEL,
    gameId: 'hexa_sort',
    spec: { radius: 2, blocked: [] },
  };
  listQuery: Prisma.LevelFindManyArgs | undefined;
  specQuery: Prisma.LevelFindFirstArgs | undefined;

  constructor(private readonly published: boolean) {}

  findMany = (query: Prisma.LevelFindManyArgs) => {
    this.listQuery = query;
    const ids = query.where?.id;
    return Promise.resolve(
      this.published &&
        query.where?.gameId === this.level.gameId &&
        typeof ids === 'object' &&
        Array.isArray(ids.in) &&
        ids.in.includes(this.level.id)
        ? [{ id: this.level.id }]
        : [],
    );
  };

  findFirst = (query: Prisma.LevelFindFirstArgs) => {
    this.specQuery = query;
    return Promise.resolve(
      this.published &&
        query.where?.gameId === this.level.gameId &&
        query.where.id === this.level.id
        ? { spec: this.level.spec }
        : null,
    );
  };
}

/** Testing API for game-scoped level queries and the selected projections. */
export class PrismaLevelRepositoryTestAPI {
  private sortLevelPublished = false;
  private game: 'hexa-sort' | 'hexa-fit' = 'hexa-sort';
  private delegate: InMemoryLevelDelegate | undefined;
  private ids: Set<string> | undefined;
  private spec: unknown;
  private error: unknown;

  givenASortLevel(): this {
    this.sortLevelPublished = true;
    return this;
  }

  givenTheGame(game: 'hexa-sort' | 'hexa-fit'): this {
    this.game = game;
    return this;
  }

  async whenTheExistingSortLevelsAreRead(): Promise<this> {
    const repository = this.prepareRepository();
    try {
      this.ids = await repository.existingIds('hexa-sort', [
        SORT_LEVEL,
        OTHER_LEVEL,
      ]);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheLevelSpecIsRead(): Promise<this> {
    const repository = this.prepareRepository();
    try {
      this.spec = await repository.findSpec(this.game, SORT_LEVEL);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenOnlyThePublishedSortLevelIsReturned(): this {
    expect(this.error).toBeUndefined();
    expect(this.ids).toEqual(new Set([SORT_LEVEL]));
    expect(this.delegate?.listQuery).toEqual({
      where: { id: { in: [SORT_LEVEL, OTHER_LEVEL] }, gameId: 'hexa_sort' },
      select: { id: true },
    });
    return this;
  }

  thenTheSortSpecIsReturned(): this {
    expect(this.error).toBeUndefined();
    expect(this.spec).toEqual({ radius: 2, blocked: [] });
    expect(this.delegate?.specQuery).toEqual({
      where: { id: SORT_LEVEL, gameId: 'hexa_sort' },
      select: { spec: true },
    });
    return this;
  }

  thenNoSpecIsReturned(): this {
    expect(this.error).toBeUndefined();
    expect(this.spec).toBeNull();
    return this;
  }

  private prepareRepository(): PrismaLevelRepository {
    this.delegate = new InMemoryLevelDelegate(this.sortLevelPublished);
    return new PrismaLevelRepository({
      level: this.delegate,
    } as unknown as LevelClient);
  }
}
