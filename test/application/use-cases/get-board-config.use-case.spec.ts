import { BoardConfigUseCasesTestAPI } from '../../builders/board-config/board-config-use-cases-test-api';

describe('GetBoardConfigUseCase', () => {
  it('should_return_the_radius_2_board_with_null_updated_at_when_never_configured', async () => {
    // Given
    const scenario =
      new BoardConfigUseCasesTestAPI().givenNoBoardWasConfigured();

    // When
    await scenario.whenADeviceReadsTheBoardOf('hexa-merge');

    // Then
    scenario.thenTheBoardIs(2, 'never-saved');
  });

  it('should_return_the_saved_board_when_the_admin_configured_it', async () => {
    // Given
    const scenario =
      new BoardConfigUseCasesTestAPI().givenTheAdminSavedALargerBoard();

    // When
    await scenario.whenADeviceReadsTheBoardOf('hexa-merge');

    // Then
    scenario.thenTheBoardIs(3, 'saved');
  });

  it.each(['hexa-lines', 'hexa-fit', 'hexa-sort'] as const)(
    'should_reject_with_invalid_when_the_game_is_%s',
    async (gameId) => {
      // Given
      const scenario = new BoardConfigUseCasesTestAPI();

      // When
      await scenario.whenADeviceReadsTheBoardOf(gameId);

      // Then
      scenario.thenItIsRefusedAsInvalidWith('this game has no board config');
    },
  );
});
