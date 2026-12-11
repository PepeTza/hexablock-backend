import { sortBoardCells } from '../../../src/domain/level/sort-board';
import { SortLevelSpecMother } from './sort-level-spec-mother';

/** The board a Sort board test names, in primitives. */
export interface SortBoard {
  readonly radius: number;
  readonly blockedCells: number;
}

/**
 * Testing API: the free cells of a Hexa Sort level, which bound its
 * plausible scores (#47). `given` records the board; `when` builds the spec
 * with `SortLevelSpecMother` and counts its cells; `then` checks the count.
 */
export class SortBoardTestAPI {
  private board: SortBoard | null = null;
  private rawSpec: unknown = undefined;
  private cells: number | null = null;

  // GIVEN
  givenALevelBoard(board: SortBoard): this {
    this.board = board;
    return this;
  }

  /** A stored spec as it came from the database, valid or not. */
  givenAStoredSpec(spec: unknown): this {
    this.rawSpec = spec;
    return this;
  }

  /** A radius-2 spec that lists the same blocked cell twice. */
  givenABlockedCellListedTwice(): this {
    const [cell] = SortLevelSpecMother.everyBoardCell();
    this.rawSpec = SortLevelSpecMother.aSpecWith({
      radius: 2,
      blocked: [cell, cell],
    });
    return this;
  }

  // WHEN
  whenTheCellsAreCounted(): this {
    const spec = this.board === null ? this.rawSpec : this.specOf(this.board);
    this.cells = sortBoardCells(spec);
    return this;
  }

  // THEN
  thenTheFreeCellsAre(cells: number): this {
    expect(this.cells).toBe(cells);
    return this;
  }

  private specOf(board: SortBoard): Record<string, unknown> {
    const blocked = SortLevelSpecMother.everyBoardCell().slice(
      0,
      board.blockedCells,
    );
    return SortLevelSpecMother.aSpecWith({ radius: board.radius, blocked });
  }
}
