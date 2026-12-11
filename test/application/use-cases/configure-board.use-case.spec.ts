import { BoardConfigUseCasesTestAPI } from '../../builders/board-config/board-config-use-cases-test-api';

describe('ConfigureBoardUseCase', () => {
  it.each([2, 3, 6])(
    'should_save_the_board_and_record_the_admin_when_the_radius_is_%i',
    async (radius) => {
      // Given: 2 and 6 are the ends of the allowed range.
      const scenario =
        new BoardConfigUseCasesTestAPI().givenNoBoardWasConfigured();

      // When
      await scenario.whenTheAdminConfigures('hexa-merge', { radius });

      // Then
      scenario
        .thenTheBoardIs(radius, 'saved')
        .thenTheStoredBoardHasRadiusSavedByTheAdmin(radius);
    },
  );

  it('should_replace_the_saved_board_when_the_admin_configures_it_again', async () => {
    // Given
    const scenario =
      new BoardConfigUseCasesTestAPI().givenTheAdminSavedALargerBoard();

    // When: shrinking it back to the standard board.
    await scenario.whenTheAdminConfigures('hexa-merge', { radius: 2 });

    // Then
    scenario.thenTheStoredBoardHasRadiusSavedByTheAdmin(2);
  });

  it.each<[string, unknown]>([
    ['below the range', 1],
    ['above the range', 7],
    ['a decimal', 2.5],
    ['text', '3'],
    ['missing', undefined],
  ])(
    'should_reject_with_invalid_and_store_nothing_when_the_radius_is_%s',
    async (_case, radius) => {
      // Given
      const scenario =
        new BoardConfigUseCasesTestAPI().givenNoBoardWasConfigured();

      // When
      await scenario.whenTheAdminConfigures('hexa-merge', { radius });

      // Then
      scenario
        .thenItIsRefusedAsInvalidWith('radius must be an integer from 2 to 6')
        .thenNothingIsStored();
    },
  );

  it('should_reject_with_invalid_and_store_nothing_when_the_game_is_hexa_sort', async () => {
    // Given
    const scenario =
      new BoardConfigUseCasesTestAPI().givenNoBoardWasConfigured();

    // When
    await scenario.whenTheAdminConfigures('hexa-sort', { radius: 3 });

    // Then
    scenario
      .thenItIsRefusedAsInvalidWith('this game has no board config')
      .thenNothingIsStored();
  });
});
