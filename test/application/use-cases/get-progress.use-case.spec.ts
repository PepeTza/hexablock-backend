import { PlayerProgressMother } from '../../builders/player-progress-mother';
import {
  OTHER_PLAYER_ID,
  PLAYER_ID,
  ProgressTestBuilder,
} from '../../builders/progress-test-builder';

describe('GetProgressUseCase', () => {
  it('should_return_only_the_games_the_player_has_played', async () => {
    // Arrange
    const scenario = new ProgressTestBuilder()
      .givenStoredProgress(
        PlayerProgressMother.stored(
          PlayerProgressMother.withBestScore('hexa-lines', 700),
        ),
        PLAYER_ID,
      )
      .build();

    // Act
    const mine = await scenario.whenGetting(PLAYER_ID);
    const someoneElse = await scenario.whenGetting(OTHER_PLAYER_ID);

    // Assert
    expect(mine.map((entry) => entry.progress.gameId)).toEqual(['hexa-lines']);
    expect(someoneElse).toEqual([]);
  });
});
