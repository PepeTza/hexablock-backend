import type {
  IProgressRepository,
  StoredProgress,
} from '../../src/application/ports/progress-repository';
import { GetProgressUseCase } from '../../src/application/use-cases/get-progress.use-case';
import { SyncProgressUseCase } from '../../src/application/use-cases/sync-progress.use-case';
import type { GameId } from '../../src/domain/game/game-id';
import type {
  PlayerProgress,
  PlayerProgressProps,
} from '../../src/domain/progress/player-progress';
import { FakeLevelRepository, FIXED_NOW } from './port-fakes';

/** The player who syncs or reads progress in every scenario. */
export const PLAYER_ID = 'user-1';

/** A player who never synced anything. */
export const OTHER_PLAYER_ID = 'user-2';

/** Fake `IProgressRepository`: one progress per user and game, in memory. */
class InMemoryProgressRepository implements IProgressRepository {
  private readonly stored = new Map<string, Map<GameId, PlayerProgress>>();

  put(userId: string, progress: PlayerProgress): void {
    this.gamesOf(userId).set(progress.gameId, progress);
  }

  get(userId: string, gameId: GameId): PlayerProgress | undefined {
    return this.stored.get(userId)?.get(gameId);
  }

  count(): number {
    let total = 0;
    for (const games of this.stored.values()) {
      total += games.size;
    }
    return total;
  }

  findAll(userId: string): Promise<StoredProgress[]> {
    const games = this.stored.get(userId) ?? new Map<GameId, PlayerProgress>();
    return Promise.resolve(
      [...games.values()].map((progress) => ({
        progress,
        updatedAt: FIXED_NOW,
      })),
    );
  }

  save(
    userId: string,
    gameId: GameId,
    change: (current: PlayerProgress | null) => PlayerProgress,
  ): Promise<StoredProgress> {
    const progress = change(this.get(userId, gameId) ?? null);
    this.gamesOf(userId).set(gameId, progress);
    return Promise.resolve({ progress, updatedAt: FIXED_NOW });
  }

  private gamesOf(userId: string): Map<GameId, PlayerProgress> {
    const existing = this.stored.get(userId);
    if (existing) {
      return existing;
    }
    const games = new Map<GameId, PlayerProgress>();
    this.stored.set(userId, games);
    return games;
  }
}

/**
 * Testing API handle for `GET /progress` and `PUT /progress/:gameId`
 * (CU-11, CU-12): tests sync or read progress and observe what was stored,
 * never the wiring.
 */
export class ProgressScenario {
  constructor(
    private readonly repository: InMemoryProgressRepository,
    private readonly levels: FakeLevelRepository,
  ) {}

  whenSyncing(
    gameId: GameId,
    progress: PlayerProgressProps,
    userId: string = PLAYER_ID,
  ): Promise<StoredProgress> {
    return new SyncProgressUseCase(this.repository, this.levels).execute({
      userId,
      gameId,
      progress,
    });
  }

  whenGetting(userId: string = PLAYER_ID): Promise<StoredProgress[]> {
    return new GetProgressUseCase(this.repository).execute(userId);
  }

  /** The progress the server keeps for that player and game, if any. */
  storedProgressOf(
    gameId: GameId,
    userId: string = PLAYER_ID,
  ): PlayerProgress | undefined {
    return this.repository.get(userId, gameId);
  }

  /** How many progresses the server keeps, over every player and game. */
  storedCount(): number {
    return this.repository.count();
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * the stored progress and the published levels in ubiquitous language,
 * hiding the fakes of the ports.
 */
export class ProgressTestBuilder {
  private readonly progresses: { userId: string; progress: PlayerProgress }[] =
    [];
  private readonly published = new Map<string, GameId>();

  givenStoredProgress(
    progress: PlayerProgress,
    userId: string = PLAYER_ID,
  ): this {
    this.progresses.push({ userId, progress });
    return this;
  }

  givenPublishedLevel(gameId: GameId, levelId: string): this {
    this.published.set(levelId, gameId);
    return this;
  }

  build(): ProgressScenario {
    const repository = new InMemoryProgressRepository();
    for (const { userId, progress } of this.progresses) {
      repository.put(userId, progress);
    }
    return new ProgressScenario(
      repository,
      new FakeLevelRepository(this.published),
    );
  }
}
