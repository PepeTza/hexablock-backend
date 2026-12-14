import { PrismaProgressRepository } from '../../../src/adapters/persistence/prisma-progress-repository';
import type { StoredProgress } from '../../../src/application/ports/progress-repository';
import { PlayerProgress } from '../../../src/domain/progress/player-progress';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { InMemoryProgressPrisma } from './in-memory-progress-prisma';
import {
  PROGRESS_PLAYER,
  ProgressRowMother,
  SAVED_PROGRESS_AT,
} from './progress-row-mother';

type StoredGame = 'hexa-fit' | 'hexa-lines';

/** Testing API for Prisma progress reads and writes. */
export class PrismaProgressRepositoryTestAPI {
  private storedGames: StoredGame[] = ['hexa-fit'];
  private deviceLevel: { score: number; stars: number } | null = null;
  private world: InMemoryProgressPrisma | null = null;
  private result: StoredProgress | null = null;
  private listed: StoredProgress[] = [];
  private failure: unknown = null;

  givenProgressIsStoredFor(...games: [StoredGame, ...StoredGame[]]): this {
    this.storedGames = games;
    return this;
  }

  givenTheDeviceReportsAResult(score: number, stars: number): this {
    this.deviceLevel = { score, stars };
    return this;
  }

  whenThePlayerSyncsProgress(): Promise<this> {
    return this.capture(async () => {
      const repository = this.prepareRepository();
      const device =
        this.deviceLevel === null
          ? null
          : PlayerProgress.create(
              PlayerProgressMother.aLevelProgress({
                levels: [
                  {
                    level: 'A',
                    bestScore: this.deviceLevel.score,
                    stars: this.deviceLevel.stars,
                  },
                ],
              }),
            );
      this.result = await repository.save(
        PROGRESS_PLAYER,
        'hexa-fit',
        (stored) => {
          if (device !== null) return stored?.merge(device) ?? device;
          if (stored === null)
            throw new Error('The stored progress fixture is missing');
          return stored;
        },
      );
    });
  }

  whenAllProgressIsRead(): Promise<this> {
    return this.capture(async () => {
      this.listed = await this.prepareRepository().findAll(PROGRESS_PLAYER);
    });
  }

  thenTheOriginalProgressAndSaveTimeAreKept(): this {
    const rows = this.world?.fitRows();
    expect(this.failure).toBeNull();
    expect(this.result?.updatedAt).toBe(rows?.game?.updatedAt);
    expect(this.result?.progress.levels).toEqual([
      PlayerProgressMother.level({ level: 'A', bestScore: 1800, stars: 2 }),
    ]);
    expect(this.world?.storedARevision()).toBe(false);
    return this;
  }

  thenTheStoredProgressWasReadUnderItsLock(): this {
    expect(this.failure).toBeNull();
    expect(this.world?.loadedTheGameUnderLock()).toBe(true);
    return this;
  }

  thenOnlyTheImprovedLevelAndItsGameDateArePersisted(): this {
    const game = this.world?.fitRows().game;
    const level = ProgressRowMother.aFitLevel({ stars: 3 });
    expect(this.failure).toBeNull();
    expect(this.result?.updatedAt).toEqual(new Date(SAVED_PROGRESS_AT));
    expect(game?.updatedAt).toEqual(new Date(SAVED_PROGRESS_AT));
    expect(this.world?.fitRows().levels).toEqual([level]);
    expect(this.world?.storedLevelRevisions()).toEqual([
      {
        insert: {
          userId: PROGRESS_PLAYER,
          levelId: level.levelId,
          bestScore: 1800,
          stars: 3,
        },
        update: { bestScore: 1800, stars: 3 },
      },
    ]);
    return this;
  }

  thenEachLevelIsListedOnlyUnderItsOwnGame(): this {
    expect(this.failure).toBeNull();
    expect(
      this.listed.map(({ progress }) => [
        progress.gameId,
        progress.levels.length,
      ]),
    ).toEqual([
      ['hexa-lines', 0],
      ['hexa-fit', 1],
    ]);
    return this;
  }

  private prepareRepository(): PrismaProgressRepository {
    this.world = new InMemoryProgressPrisma(
      this.storedGames.map((game) =>
        game === 'hexa-lines'
          ? ProgressRowMother.aLinesGame()
          : ProgressRowMother.aFitGame({
              ...(this.storedGames.includes('hexa-lines')
                ? { updatedAt: SAVED_PROGRESS_AT }
                : {}),
            }),
      ),
      [ProgressRowMother.aFitLevel()],
      new Date(SAVED_PROGRESS_AT),
    );
    return new PrismaProgressRepository(this.world.client());
  }

  private async capture(action: () => Promise<void>): Promise<this> {
    try {
      await action();
    } catch (error: unknown) {
      this.failure = error;
    }
    return this;
  }
}
