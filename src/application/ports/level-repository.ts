import type { GameId } from '../../domain/game/game-id';

/**
 * Port: the published levels (RN-37), as the score and progress use cases
 * read them. Listing and publishing live in `ILevelCatalog`.
 */
export interface ILevelRepository {
  /** The ids among `levelIds` that are published levels of `gameId`. */
  existingIds(
    gameId: GameId,
    levelIds: readonly string[],
  ): Promise<Set<string>>;

  /**
   * The stored spec of `levelId`, or `null` if it is not a published level
   * of `gameId`. The spec was validated when it was published.
   */
  findSpec(gameId: GameId, levelId: string): Promise<unknown>;
}
