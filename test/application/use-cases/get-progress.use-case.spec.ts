import { ProgressTestAPI } from '../../builders/progress-sync/progress-test-api';

describe('GetProgressUseCase', () => {
  it('should_return_only_the_players_games_when_reading_progress', async () => {
    // Given
    const api = new ProgressTestAPI().givenStoredEndlessProgress(
      'hexa-lines',
      700,
    );

    // When
    await api.whenThePlayerReadsTheirProgress();

    // Then
    api.thenOnlyThePlayerOwnsTheStoredGame();
  });
});
