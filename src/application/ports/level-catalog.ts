import type { GameId } from '../../domain/game/game-id';
import type { LevelDefinition } from '../../domain/level/level-definition';

/**
 * Read model of a published level: the `LevelDefinition` JSON of
 * api-contracts §6, with the identity and order the catalog gave it.
 */
export interface PublishedLevel {
  readonly id: string;
  readonly gameId: GameId;
  readonly order: number;
  readonly schemaVersion: number;
  readonly spec: unknown;
  readonly publishedAt: Date;
}

/**
 * Port: the level catalog (CU-15, CU-17). It only appends; there is no
 * operation to update or delete a level (RN-37). Kept apart from
 * `ILevelRepository`, so progress and scores depend only on what they use
 * (ISP).
 */
export interface ILevelCatalog {
  /**
   * Appends the level at `order = last + 1` of its game, together with its
   * seed config, atomically.
   */
  publish(level: LevelDefinition): Promise<PublishedLevel>;

  /** The levels of `gameId` with `order > after`, sorted by `order`. */
  listAfter(gameId: GameId, after: number): Promise<PublishedLevel[]>;
}
