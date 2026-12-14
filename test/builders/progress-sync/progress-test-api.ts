import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import type {
  IProgressRepository,
  StoredProgress,
} from '../../../src/application/ports/progress-repository';
import { GetProgressUseCase } from '../../../src/application/use-cases/get-progress.use-case';
import { SyncProgressUseCase } from '../../../src/application/use-cases/sync-progress.use-case';
import type { GameId } from '../../../src/domain/game/game-id';
import { PlayerProgress } from '../../../src/domain/progress/player-progress';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import {
  PlayerProgressMother,
  type LevelName,
} from '../player-progress/player-progress-mother';

const PLAYER_ID = 'user-1';
const OTHER_PLAYER_ID = 'user-2';
const UPDATED_AT = new Date('2026-11-22T10:00:00.000Z');

interface ProgressActor {
  readonly gameId: GameId;
  readonly bestScore: number;
  readonly level?: LevelName;
  readonly levelBestScore?: number;
  readonly stars?: number | null;
  readonly owner?: 'player' | 'another player';
}

class InMemoryProgressRepository implements IProgressRepository {
  private readonly records = new Map<string, PlayerProgress>();

  seed(userId: string, progress: PlayerProgress): void {
    this.records.set(this.key(userId, progress.gameId), progress);
  }

  findAll(userId: string): Promise<StoredProgress[]> {
    const prefix = `${userId}:`;
    return Promise.resolve(
      [...this.records.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([, progress]) => ({ progress, updatedAt: UPDATED_AT })),
    );
  }

  save(
    userId: string,
    gameId: GameId,
    change: (current: PlayerProgress | null) => PlayerProgress,
  ): Promise<StoredProgress> {
    const key = this.key(userId, gameId);
    const progress = change(this.records.get(key) ?? null);
    this.records.set(key, progress);
    return Promise.resolve({ progress, updatedAt: UPDATED_AT });
  }

  stored(userId: string, gameId: GameId): PlayerProgress | null {
    return this.records.get(this.key(userId, gameId)) ?? null;
  }

  count(): number {
    return this.records.size;
  }

  private key(userId: string, gameId: GameId): string {
    return `${userId}:${gameId}`;
  }
}

/** Testing API for reading a player's progress and syncing new results. */
export class ProgressTestAPI {
  private readonly actors: ProgressActor[] = [];
  private readonly publishedLevels: { gameId: GameId; level: LevelName }[] = [];
  private pathGame: GameId | null = null;
  private incoming: ProgressActor = { gameId: 'hexa-lines', bestScore: 0 };
  private repository: InMemoryProgressRepository | null = null;
  private ownProgress: StoredProgress[] = [];
  private anotherPlayersProgress: StoredProgress[] = [];
  private synced: StoredProgress | null = null;
  private error: unknown = null;

  // GIVEN
  givenStoredEndlessProgress(gameId: GameId, bestScore: number): this {
    this.actors.push({ gameId, bestScore, owner: 'player' });
    return this;
  }

  givenStoredLevelProgress(
    gameId: GameId,
    level: LevelName,
    bestScore: number,
    stars: number | null,
  ): this {
    this.actors.push({
      gameId,
      bestScore: 0,
      level,
      levelBestScore: bestScore,
      stars,
      owner: 'player',
    });
    return this;
  }

  givenAnIncomingEndlessProgress(gameId: GameId, bestScore: number): this {
    this.incoming = { gameId, bestScore };
    return this;
  }

  givenAnIncomingLevelProgress(
    gameId: GameId,
    level: LevelName,
    bestScore: number,
    stars: number | null,
  ): this {
    this.incoming = {
      gameId,
      bestScore: 0,
      level,
      levelBestScore: bestScore,
      stars,
    };
    return this;
  }

  givenTheSyncPathIs(gameId: GameId): this {
    this.pathGame = gameId;
    return this;
  }

  givenPublishedLevel(gameId: GameId, level: LevelName): this {
    this.publishedLevels.push({ gameId, level });
    return this;
  }

  // WHEN
  async whenThePlayerReadsTheirProgress(): Promise<this> {
    this.prepareRepository();
    const useCase = new GetProgressUseCase(this.requiredRepository());
    try {
      this.ownProgress = await useCase.execute(PLAYER_ID);
      this.anotherPlayersProgress = await useCase.execute(OTHER_PLAYER_ID);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheProgressIsSynced(): Promise<this> {
    this.prepareRepository();
    const published = new Map(
      this.publishedLevels.map(({ gameId, level }) => [
        PlayerProgressMother.level({ level }).levelId,
        gameId,
      ]),
    );
    try {
      this.synced = await new SyncProgressUseCase(
        this.requiredRepository(),
        new InMemoryLevelRepository(published),
      ).execute({
        userId: PLAYER_ID,
        gameId: this.pathGame ?? this.incoming.gameId,
        progress: this.propsOf(this.incoming),
      });
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenOnlyThePlayerOwnsTheStoredGame(): this {
    expect(this.error).toBeNull();
    expect(this.ownProgress.map(({ progress }) => progress.gameId)).toEqual([
      'hexa-lines',
    ]);
    expect(this.anotherPlayersProgress).toEqual([]);
    return this;
  }

  thenTheIncomingScoreIsStored(gameId: GameId, score: number): this {
    expect(this.error).toBeNull();
    expect(this.synced?.progress.gameId).toBe(gameId);
    expect(this.synced?.progress.bestScore).toBe(score);
    expect(this.requiredRepository().stored(PLAYER_ID, gameId)?.bestScore).toBe(
      score,
    );
    return this;
  }

  thenTheStoredLevelResultIsMerged(
    level: LevelName,
    bestScore: number,
    stars: number | null,
  ): this {
    expect(this.error).toBeNull();
    const expected = [
      {
        levelId: PlayerProgressMother.level({ level }).levelId,
        bestScore,
        stars,
      },
    ];
    expect(this.synced?.progress.levels).toEqual(expected);
    expect(
      this.requiredRepository().stored(PLAYER_ID, this.incoming.gameId)?.levels,
    ).toEqual(expected);
    return this;
  }

  thenSyncIsRejectedAs(kind: ApplicationErrorKind, message: string): this {
    expectApplicationError(this.error, kind, message);
    return this;
  }

  thenNoProgressWasStored(): this {
    expect(this.requiredRepository().count()).toBe(0);
    return this;
  }

  private prepareRepository(): void {
    if (this.repository !== null) return;
    this.repository = new InMemoryProgressRepository();
    for (const actor of this.actors) {
      const userId =
        actor.owner === 'another player' ? OTHER_PLAYER_ID : PLAYER_ID;
      this.repository.seed(userId, PlayerProgress.create(this.propsOf(actor)));
    }
  }

  private propsOf(actor: ProgressActor) {
    if (actor.level === undefined) {
      return PlayerProgressMother.anEndlessProgress({
        gameId: actor.gameId,
        bestScore: actor.bestScore,
      });
    }
    return PlayerProgressMother.aLevelProgress({
      gameId: actor.gameId,
      levels: [
        {
          level: actor.level,
          bestScore: actor.levelBestScore ?? 0,
          stars: actor.stars ?? null,
        },
      ],
    });
  }

  private requiredRepository(): InMemoryProgressRepository {
    if (this.repository === null)
      throw new Error('The progress fake is not ready');
    return this.repository;
  }
}
