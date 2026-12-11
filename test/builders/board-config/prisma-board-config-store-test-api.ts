import type { StoredBoardConfig } from '../../../src/application/ports/board-config-store';
import { toStoredBoard } from '../../../src/adapters/persistence/prisma-board-config-store';
import { BoardConfig } from '../../../src/domain/board/board-config';
import {
  A_ROW_SAVED_AT,
  BoardConfigRowMother,
  type BoardConfigRowOverrides,
} from './board-config-row-mother';

/**
 * Testing API: how `PrismaBoardConfigStore` reads a `board_configs` row
 * (#47). `given` records the row's radius; `when` reads the row from
 * `BoardConfigRowMother` (catching a refusal); `then` checks the stored
 * config or the refusal.
 */
export class PrismaBoardConfigStoreTestAPI {
  private data: BoardConfigRowOverrides = {};
  private stored: StoredBoardConfig | null = null;
  private error: unknown = null;

  // GIVEN
  givenARowWithRadius(radius: number): this {
    this.data = { radius };
    return this;
  }

  // WHEN
  whenTheRowIsRead(): this {
    try {
      this.stored = toStoredBoard(BoardConfigRowMother.aMergeRow(this.data));
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenTheBoardHasRadiusAndTheRowDate(radius: number): this {
    expect(this.error).toBeNull();
    expect(this.stored).toEqual({
      config: BoardConfig.create(radius),
      updatedAt: A_ROW_SAVED_AT,
    });
    return this;
  }

  thenTheRowIsRefusedWith(message: string): this {
    expect(this.stored).toBeNull();
    expect(this.error).toEqual(new Error(message));
    return this;
  }
}
