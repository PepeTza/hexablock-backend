import type {
  BoardConfig,
  BoardConfigGameId,
} from '../../domain/board/board-config';

/** A board config the admin saved, and when. */
export interface StoredBoardConfig {
  readonly config: BoardConfig;
  readonly updatedAt: Date;
}

/**
 * Port: the board sizes of the endless games (#47). Kept apart from the seed
 * configs, so each use case depends only on what it uses (ISP).
 */
export interface IBoardConfigStore {
  /** The config of `gameId`, or `null` if the admin never saved one. */
  findForGame(gameId: BoardConfigGameId): Promise<StoredBoardConfig | null>;

  /**
   * Creates or replaces the config of `gameId`, recording who changed it and
   * when. There is always at most one per game.
   */
  save(
    gameId: BoardConfigGameId,
    config: BoardConfig,
    updatedBy: string,
  ): Promise<StoredBoardConfig>;
}
