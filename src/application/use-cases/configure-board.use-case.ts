import { BoardConfig } from '../../domain/board/board-config';
import type { GameId } from '../../domain/game/game-id';
import { ApplicationError } from '../errors/application-error';
import type { IBoardConfigStore } from '../ports/board-config-store';
import {
  assertBoardConfigGame,
  type BoardConfigView,
} from './get-board-config.use-case';

export interface ConfigureBoardInput {
  /** The admin who changes it, already checked by the guards. */
  readonly updatedBy: string;
  /** The `gameId` of the path. */
  readonly gameId: GameId;
  /** The `radius` of the body, still unchecked. */
  readonly radius: unknown;
}

/**
 * An admin sets the board size of an endless game (#47). It applies from the
 * next game a device starts (api-contracts §8). Returns the updated config in
 * the same shape as the `GET`.
 */
export class ConfigureBoardUseCase {
  constructor(private readonly store: IBoardConfigStore) {}

  async execute(input: ConfigureBoardInput): Promise<BoardConfigView> {
    const gameId = assertBoardConfigGame(input.gameId);
    const config = BoardConfig.parse(input.radius);
    if (!config.ok) {
      throw new ApplicationError('invalid', config.error);
    }
    const stored = await this.store.save(gameId, config.value, input.updatedBy);
    return { gameId, ...stored };
  }
}
