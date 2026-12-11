import {
  BoardConfig,
  type BoardConfigGameId,
  hasBoardConfig,
} from '../../domain/board/board-config';
import type { GameId } from '../../domain/game/game-id';
import { ApplicationError } from '../errors/application-error';
import type {
  IBoardConfigStore,
  StoredBoardConfig,
} from '../ports/board-config-store';

/** Message of the `400` for a game whose board is not configurable (§8). */
export const GAME_WITHOUT_BOARD_CONFIG_MESSAGE =
  'this game has no board config';

/** A board config as the clients see it (api-contracts §8). */
export interface BoardConfigView {
  readonly gameId: BoardConfigGameId;
  readonly config: BoardConfig;
  /** `null` while the admin has never configured it. */
  readonly updatedAt: Date | null;
}

/**
 * The board size a device uses for its next games (#47). A game the admin
 * never configured gets the standard board of radius 2.
 */
export class GetBoardConfigUseCase {
  constructor(private readonly store: IBoardConfigStore) {}

  async execute(gameId: GameId): Promise<BoardConfigView> {
    const boardGame = assertBoardConfigGame(gameId);
    return viewOf(boardGame, await this.store.findForGame(boardGame));
  }
}

/** `gameId` narrowed to a game with a board config, or 400 `invalid`. */
export function assertBoardConfigGame(gameId: GameId): BoardConfigGameId {
  if (!hasBoardConfig(gameId)) {
    throw new ApplicationError('invalid', GAME_WITHOUT_BOARD_CONFIG_MESSAGE);
  }
  return gameId;
}

/** The saved config, or the standard board with no date. */
export function viewOf(
  gameId: BoardConfigGameId,
  stored: StoredBoardConfig | null,
): BoardConfigView {
  return stored === null
    ? { gameId, config: BoardConfig.standard(), updatedAt: null }
    : { gameId, ...stored };
}
