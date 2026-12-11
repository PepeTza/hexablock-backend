import { ApiProperty } from '@nestjs/swagger';

import type { BoardConfigView } from '../../../application/use-cases/get-board-config.use-case';
import {
  BOARD_CONFIG_GAMES,
  type BoardConfigGameId,
  MAX_BOARD_RADIUS,
  MIN_BOARD_RADIUS,
} from '../../../domain/board/board-config';

/** The `BoardConfig` object of api-contracts §8. */
export class BoardConfigResponse {
  @ApiProperty({
    type: 'integer',
    minimum: MIN_BOARD_RADIUS,
    maximum: MAX_BOARD_RADIUS,
    example: 2,
  })
  readonly radius!: number;
}

/** Body of both board config endpoints. */
export class GameBoardConfigResponse {
  @ApiProperty({ enum: BOARD_CONFIG_GAMES, example: 'hexa-merge' })
  readonly gameId!: BoardConfigGameId;

  @ApiProperty({ type: BoardConfigResponse })
  readonly config!: BoardConfigResponse;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-12-10T22:05:00.000Z',
    description: 'null while the admin has never configured it',
  })
  readonly updatedAt!: string | null;
}

/** The view in the contract's JSON. */
export function toBoardConfigBody(
  view: BoardConfigView,
): GameBoardConfigResponse {
  return {
    gameId: view.gameId,
    config: { radius: view.config.radius },
    updatedAt: view.updatedAt?.toISOString() ?? null,
  };
}
