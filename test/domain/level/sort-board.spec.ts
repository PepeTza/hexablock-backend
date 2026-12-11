import { SortBoardTestAPI } from '../../builders/sort-level-spec/sort-board-test-api';

describe('sortBoardCells', () => {
  it.each<[number, number, number]>([
    [2, 0, 19],
    [2, 2, 17],
    [3, 0, 37],
  ])(
    'should_count_the_cells_of_the_radius_minus_the_blocked_ones_when_the_radius_is_%i_and_%i_are_blocked',
    (radius, blockedCells, cells) => {
      // Given
      const level = new SortBoardTestAPI().givenALevelBoard({
        radius,
        blockedCells,
      });

      // When
      level.whenTheCellsAreCounted();

      // Then
      level.thenTheFreeCellsAre(cells);
    },
  );

  it.each<[string, unknown]>([
    ['not_an_object', null],
    ['without_a_radius', { blocked: [] }],
    ['without_blocked_cells', { radius: 2 }],
    ['with_a_fractional_radius', { radius: 2.5, blocked: [] }],
    ['with_a_radius_below_2', { radius: 1, blocked: [] }],
    ['with_a_radius_above_6', { radius: 7, blocked: [] }],
  ])(
    'should_count_the_standard_19_cells_when_the_stored_spec_is_%s',
    (_case, spec) => {
      // Given: a level stored without the validator (by hand, or before it
      // existed). Refusing it would block every score of the level.
      const level = new SortBoardTestAPI().givenAStoredSpec(spec);

      // When
      level.whenTheCellsAreCounted();

      // Then: the board the limit assumed before #47.
      level.thenTheFreeCellsAre(19);
    },
  );

  it('should_count_the_standard_19_cells_when_every_cell_is_blocked', () => {
    // Given: a stored spec with no free cell, which no level can be played on.
    const level = new SortBoardTestAPI().givenALevelBoard({
      radius: 2,
      blockedCells: 19,
    });

    // When
    level.whenTheCellsAreCounted();

    // Then: the board the limit assumed before #47.
    level.thenTheFreeCellsAre(19);
  });

  it('should_count_a_blocked_cell_once_when_the_spec_lists_it_twice', () => {
    // Given
    const level = new SortBoardTestAPI().givenABlockedCellListedTwice();

    // When
    level.whenTheCellsAreCounted();

    // Then
    level.thenTheFreeCellsAre(18);
  });
});
