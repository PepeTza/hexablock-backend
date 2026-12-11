import type { BoardConfigView } from '../../../src/application/use-cases/get-board-config.use-case';
import { ConfigureBoardUseCase } from '../../../src/application/use-cases/configure-board.use-case';
import { GetBoardConfigUseCase } from '../../../src/application/use-cases/get-board-config.use-case';
import { BoardConfig } from '../../../src/domain/board/board-config';
import type { GameId } from '../../../src/domain/game/game-id';
import { InMemoryBoardConfigStore } from '../fakes/in-memory-board-config-store';
import {
  type BoardConfigKind,
  type BoardConfigOverrides,
  BoardConfigMother,
} from './board-config-mother';

/** The admin who configures the board in every scenario. */
const AN_ADMIN = 'admin-1';

/** When the admin's saves happen in every scenario. */
const SAVED_AT = new Date('2026-12-10T10:00:00.000Z');

/**
 * Testing API: an admin configures the board size and a device reads it
 * (#47, api-contracts §8). `given` records the board already saved, if any;
 * `when` runs `GetBoardConfigUseCase` or `ConfigureBoardUseCase` on a fake
 * store (catching a refusal); `then` checks the view, the stored config or
 * the refusal.
 */
export class BoardConfigUseCasesTestAPI {
  private readonly store = new InMemoryBoardConfigStore(SAVED_AT);
  private savedKind: BoardConfigKind | null = null;
  private view: BoardConfigView | null = null;
  private error: unknown = null;

  // GIVEN
  givenNoBoardWasConfigured(): this {
    this.savedKind = null;
    return this;
  }

  givenTheAdminSavedALargerBoard(): this {
    this.savedKind = 'aLargerBoard';
    return this;
  }

  // WHEN
  async whenADeviceReadsTheBoardOf(gameId: GameId): Promise<this> {
    this.seedTheSavedBoard();
    await this.capture(() =>
      new GetBoardConfigUseCase(this.store).execute(gameId),
    );
    return this;
  }

  async whenTheAdminConfigures(
    gameId: GameId,
    board: BoardConfigOverrides,
  ): Promise<this> {
    this.seedTheSavedBoard();
    const { radius } = BoardConfigMother.aLargerBoard(board);
    await this.capture(() =>
      new ConfigureBoardUseCase(this.store).execute({
        updatedBy: AN_ADMIN,
        gameId,
        radius,
      }),
    );
    return this;
  }

  // THEN
  thenTheBoardIs(radius: number, saved: 'never-saved' | 'saved'): this {
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      gameId: 'hexa-merge',
      config: BoardConfig.create(radius),
      updatedAt: saved === 'saved' ? SAVED_AT : null,
    });
    return this;
  }

  thenTheStoredBoardHasRadiusSavedByTheAdmin(radius: number): this {
    expect(this.store.savedFor('hexa-merge')).toEqual({
      config: BoardConfig.create(radius),
      updatedAt: SAVED_AT,
      updatedBy: AN_ADMIN,
    });
    return this;
  }

  thenNothingIsStored(): this {
    expect(this.store.savedFor('hexa-merge')).toBeNull();
    return this;
  }

  thenItIsRefusedAsInvalidWith(message: string): this {
    expect(this.view).toBeNull();
    expect(this.error).toMatchObject({ kind: 'invalid', message });
    return this;
  }

  private seedTheSavedBoard(): void {
    if (this.savedKind !== null) {
      const { radius } = BoardConfigMother[this.savedKind]();
      this.store.seed('hexa-merge', BoardConfig.create(radius), AN_ADMIN);
    }
  }

  private async capture(run: () => Promise<BoardConfigView>): Promise<void> {
    try {
      this.view = await run();
    } catch (error: unknown) {
      this.error = error;
    }
  }
}
