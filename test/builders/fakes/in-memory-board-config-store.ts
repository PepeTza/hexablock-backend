import type {
  IBoardConfigStore,
  StoredBoardConfig,
} from '../../../src/application/ports/board-config-store';
import type {
  BoardConfig,
  BoardConfigGameId,
} from '../../../src/domain/board/board-config';

/** What the admin saved for a game, and who saved it. */
export interface SavedBoardConfig {
  readonly config: BoardConfig;
  readonly updatedAt: Date;
  readonly updatedBy: string;
}

/**
 * Fake of `IBoardConfigStore`: one config per game in a map, every save
 * stamped with the same instant. Asked for its final state, never for the
 * calls it received.
 */
export class InMemoryBoardConfigStore implements IBoardConfigStore {
  private readonly configs = new Map<BoardConfigGameId, SavedBoardConfig>();

  constructor(private readonly savedAt: Date) {}

  /** Stores a config as if the admin had saved it earlier. */
  seed(
    gameId: BoardConfigGameId,
    config: BoardConfig,
    updatedBy: string,
  ): void {
    this.configs.set(gameId, { config, updatedAt: this.savedAt, updatedBy });
  }

  findForGame(gameId: BoardConfigGameId): Promise<StoredBoardConfig | null> {
    return Promise.resolve(this.storedOf(gameId));
  }

  save(
    gameId: BoardConfigGameId,
    config: BoardConfig,
    updatedBy: string,
  ): Promise<StoredBoardConfig> {
    this.seed(gameId, config, updatedBy);
    return Promise.resolve({ config, updatedAt: this.savedAt });
  }

  /** The config saved for `gameId`, with who saved it; `null` if none. */
  savedFor(gameId: BoardConfigGameId): SavedBoardConfig | null {
    return this.configs.get(gameId) ?? null;
  }

  private storedOf(gameId: BoardConfigGameId): StoredBoardConfig | null {
    const saved = this.configs.get(gameId);
    return saved ? { config: saved.config, updatedAt: saved.updatedAt } : null;
  }
}
