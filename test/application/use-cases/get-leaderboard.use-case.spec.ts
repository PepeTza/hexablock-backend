import { LeaderboardTestAPI } from '../../builders/leaderboard/leaderboard-test-api';

describe('GetLeaderboardUseCase', () => {
  it('should_return_the_top_and_my_position_when_i_have_a_score', async () => {
    // Given
    const api = new LeaderboardTestAPI()
      .givenTheTableHasEntries('game', 2)
      .givenThePlayerHasPosition('game', 17, 120)
      .givenTheLeaderboardIsViewedFor('hexa-lines');

    // When
    await api.whenTheLeaderboardIsViewed();

    // Then
    api.thenTheTopAndMyPositionAreReturned();
  });

  it('should_return_me_null_when_i_have_no_score', async () => {
    // Given
    const api = new LeaderboardTestAPI()
      .givenTheTableHasEntries('game', 1)
      .givenThePlayerHasNoPosition('game')
      .givenTheLeaderboardIsViewedFor('hexa-lines');

    // When
    await api.whenTheLeaderboardIsViewed();

    // Then
    api.thenTheViewerHasNoPosition();
  });

  it('should_return_at_most_fifty_entries_when_viewing_a_global_level_table', async () => {
    // Given
    const api = new LeaderboardTestAPI()
      .givenTheTableHasEntries('level-sum', 60)
      .givenTheLeaderboardIsViewedFor('hexa-sort');

    // When
    await api.whenTheLeaderboardIsViewed();

    // Then
    api.thenTheTopContainsFiftyEntries();
  });

  it('should_reject_when_the_requested_level_is_not_of_the_game', async () => {
    // Given
    const api =
      new LeaderboardTestAPI().givenTheRequestedLevelBelongsToAnotherGame();

    // When
    await api.whenTheLeaderboardIsViewed();

    // Then
    api.thenTheRequestIsRejectedAs(
      'not_found',
      'unknown levelId for this game',
    );
  });

  it('should_reject_when_a_level_id_is_sent_for_a_game_without_levels', async () => {
    // Given
    const api = new LeaderboardTestAPI().givenALevelIsSentForAnEndlessGame();

    // When
    await api.whenTheLeaderboardIsViewed();

    // Then
    api.thenTheRequestIsRejectedAs(
      'invalid',
      'levelId is not allowed for this game',
    );
  });

  it('should_stamp_generated_at_and_select_the_level_table_when_viewing_a_level', async () => {
    // Given
    const api = new LeaderboardTestAPI()
      .givenTheTableHasEntries('level', 1)
      .givenTheLeaderboardIsViewedForItsLevel('hexa-sort');

    // When
    await api.whenTheLeaderboardIsViewed();

    // Then
    api.thenTheGeneratedAtUsesTheFixedClock();
  });
});
