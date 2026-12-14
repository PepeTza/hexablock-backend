import type { ILevelRepository } from '../../../src/application/ports/level-repository';
import type { GameId } from '../../../src/domain/game/game-id';

/** In-memory catalogue of published levels, indexed by id and game. */
export class InMemoryLevelRepository implements ILevelRepository {
  constructor(
    private readonly published: ReadonlyMap<string, GameId>,
    private readonly specs: ReadonlyMap<string, unknown> = new Map(),
  ) {}

  existingIds(
    gameId: GameId,
    levelIds: readonly string[],
  ): Promise<Set<string>> {
    return Promise.resolve(
      new Set(levelIds.filter((id) => this.published.get(id) === gameId)),
    );
  }

  findSpec(gameId: GameId, levelId: string): Promise<unknown> {
    return Promise.resolve(
      this.published.get(levelId) === gameId
        ? (this.specs.get(levelId) ?? {})
        : null,
    );
  }
}
