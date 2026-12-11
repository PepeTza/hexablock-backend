import { Prisma, PrismaClient } from '@prisma/client';

import type {
  IBoardConfigStore,
  StoredBoardConfig,
} from '../../application/ports/board-config-store';
import {
  BoardConfig,
  type BoardConfigGameId,
} from '../../domain/board/board-config';
import { toGameIdColumn } from './game-id-column';

/** The only part of Prisma the store needs; lets tests pass a fake. */
export type BoardConfigClient = Pick<PrismaClient, 'boardConfig'>;

type BoardConfigRow = Prisma.BoardConfigGetPayload<object>;

/** Adapter: implements `IBoardConfigStore` on the `board_configs` table. */
export class PrismaBoardConfigStore implements IBoardConfigStore {
  constructor(private readonly client: BoardConfigClient) {}

  async findForGame(
    gameId: BoardConfigGameId,
  ): Promise<StoredBoardConfig | null> {
    const row = await this.client.boardConfig.findUnique({
      where: { gameId: toGameIdColumn(gameId) },
    });
    return row === null ? null : toStoredBoard(row);
  }

  /**
   * One row per game (a plain unique index on `game_id`), so an `upsert`
   * creates or replaces it in one statement.
   */
  async save(
    gameId: BoardConfigGameId,
    config: BoardConfig,
    updatedBy: string,
  ): Promise<StoredBoardConfig> {
    const column = toGameIdColumn(gameId);
    const data = { radius: config.radius, updatedBy };
    const row = await this.client.boardConfig.upsert({
      where: { gameId: column },
      create: { ...data, gameId: column },
      update: data,
    });
    return toStoredBoard(row);
  }
}

/** A row as the port's type; a radius out of range is corrupt data. */
export function toStoredBoard(row: BoardConfigRow): StoredBoardConfig {
  return { config: BoardConfig.create(row.radius), updatedAt: row.updatedAt };
}
