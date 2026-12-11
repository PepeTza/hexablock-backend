import { LeaderboardTableTestAPI } from '../../builders/leaderboard-table/leaderboard-table-test-api';

describe('leaderboardTableOf', () => {
  it('should_use_the_game_table_when_the_game_has_no_levels', () => {
    // Given
    const request = new LeaderboardTableTestAPI()
      .givenTheGame('hexa-lines')
      .givenNoLevel();

    // When
    request.whenTheTableIsChosen();

    // Then
    request.thenItIsTheGameTable();
  });

  it('should_reject_a_level_id_when_the_game_has_no_levels', () => {
    // Given
    const request = new LeaderboardTableTestAPI()
      .givenTheGame('hexa-merge')
      .givenALevel();

    // When
    request.whenTheTableIsChosen();

    // Then
    request.thenTheRequestIsRefused();
  });

  it('should_use_the_level_table_when_a_level_game_gets_a_level_id', () => {
    // Given
    const request = new LeaderboardTableTestAPI()
      .givenTheGame('hexa-sort')
      .givenALevel();

    // When
    request.whenTheTableIsChosen();

    // Then
    request.thenItIsTheTableOfThatLevel();
  });

  it('should_sum_the_levels_when_a_level_game_gets_no_level_id', () => {
    // Given
    const request = new LeaderboardTableTestAPI()
      .givenTheGame('hexa-fit')
      .givenNoLevel();

    // When
    request.whenTheTableIsChosen();

    // Then: the global table of a level game adds its levels (RN-34).
    request.thenItIsTheSumOfTheLevels();
  });
});
