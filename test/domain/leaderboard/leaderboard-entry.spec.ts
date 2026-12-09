import { LeaderboardEntryTestAPI } from '../../builders/leaderboard-entry/leaderboard-entry-test-api';

describe('LeaderboardEntry', () => {
  it('should_create_the_entry_when_the_player_has_none', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenNoEntry();

    // When
    entry.whenAResultArrives(120);

    // Then
    entry
      .thenTheBestIs(120)
      .thenTheEntryChanged(true)
      .thenItIsAPersonalBest(true);
  });

  it('should_replace_the_entry_when_the_score_is_higher', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenTheBest(120);

    // When
    entry.whenAResultArrives(121, 'later');

    // Then
    entry
      .thenTheBestIs(121, 'later')
      .thenTheEntryChanged(true)
      .thenItIsAPersonalBest(true);
  });

  it('should_keep_the_entry_when_the_score_is_lower', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenTheBest(120, 'later');

    // When
    entry.whenAResultArrives(119, 'earlier');

    // Then
    entry
      .thenTheBestIs(120, 'later')
      .thenTheEntryChanged(false)
      .thenItIsAPersonalBest(false);
  });

  it('should_replace_the_entry_when_an_equal_score_finished_earlier', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenTheBest(120, 'later');

    // When: the earlier result arrives late, from the offline queue (#46)
    entry.whenAResultArrives(120, 'earlier');

    // Then
    entry.thenTheBestIs(120, 'earlier').thenTheEntryChanged(true);
  });

  it('should_keep_the_entry_when_an_equal_score_finished_later', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenTheBest(120, 'earlier');

    // When
    entry.whenAResultArrives(120, 'later');

    // Then
    entry.thenTheBestIs(120, 'earlier').thenTheEntryChanged(false);
  });

  it('should_keep_the_entry_when_an_equal_score_finished_at_the_same_moment', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenTheBest(120, 'midday');

    // When
    entry.whenAResultArrives(120, 'midday');

    // Then
    entry
      .thenTheBestIs(120, 'midday')
      .thenTheEntryChanged(false)
      .thenItIsAPersonalBest(false);
  });

  it('should_not_be_a_personal_best_when_an_equal_score_only_moves_the_date', () => {
    // Given
    const entry = new LeaderboardEntryTestAPI().givenTheBest(120, 'later');

    // When
    entry.whenAResultArrives(120, 'earlier');

    // Then
    entry.thenItIsAPersonalBest(false);
  });
});
