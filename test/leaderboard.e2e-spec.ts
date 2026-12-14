import {
  LEADERBOARD_MONDAY,
  LEADERBOARD_TUESDAY,
  LEADERBOARD_WEDNESDAY,
  LeaderboardE2eTestAPI,
  TOP_SCORE,
  UNKNOWN_LEADERBOARD_LEVEL,
} from './builders/leaderboard-e2e/leaderboard-e2e-test-api';

describe('Leaderboard (e2e)', () => {
  let api: LeaderboardE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_401_when_the_token_is_missing', async () => {
    // Given
    api = new LeaderboardE2eTestAPI();

    // When
    await api.whenViewingWithoutSession('hexa-lines');

    // Then
    api.thenTheStatusIs(401);
  });

  it('should_rank_by_best_score_when_the_game_has_no_levels', async () => {
    // Given
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenAPlayer('ana')
      .givenBestScore('ana', 'hexa-lines', TOP_SCORE + 900, LEADERBOARD_MONDAY)
      .givenBestScore(
        'viewer',
        'hexa-lines',
        TOP_SCORE + 700,
        LEADERBOARD_MONDAY,
      );

    // When
    await api.whenViewing('hexa-lines');

    // Then
    api.thenEndlessBoardRanksLeaderAheadOfViewer(
      'hexa-lines',
      'ana',
      TOP_SCORE + 900,
      'viewer',
      TOP_SCORE + 700,
    );
  });

  it('should_rank_the_earliest_first_when_two_scores_tie', async () => {
    // Given: the same score, Beto reached it a day earlier (RN-43).
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenBestScore('ana', 'hexa-merge', TOP_SCORE + 500, LEADERBOARD_TUESDAY)
      .givenBestScore(
        'beto',
        'hexa-merge',
        TOP_SCORE + 500,
        LEADERBOARD_MONDAY,
      );

    // When
    await api.whenViewing('hexa-merge');

    // Then
    api.thenTieBrokeInOrderWithSecondAchievedAt(
      'beto',
      'ana',
      LEADERBOARD_TUESDAY,
    );
  });

  it('should_share_the_rank_when_score_and_time_tie', async () => {
    // Given
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenALevel('level', 'hexa-sort')
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenBestScore('ana', 'hexa-sort', 800, LEADERBOARD_MONDAY, 'level')
      .givenBestScore('beto', 'hexa-sort', 800, LEADERBOARD_MONDAY, 'level')
      .givenBestScore('viewer', 'hexa-sort', 300, LEADERBOARD_MONDAY, 'level');

    // When
    await api.whenViewing('hexa-sort', 'level');

    // Then
    api.thenEntriesShareRanksAndViewerIs([1, 1, 3], { rank: 3, score: 300 });
  });

  it('should_rank_by_level_score_when_a_level_id_is_given', async () => {
    // Given: Ana leads this level, though Beto is better on another.
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenALevel('level', 'hexa-fit')
      .givenALevel('other', 'hexa-fit')
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenBestScore('ana', 'hexa-fit', 600, LEADERBOARD_MONDAY, 'level')
      .givenBestScore('beto', 'hexa-fit', 400, LEADERBOARD_MONDAY, 'level')
      .givenBestScore('beto', 'hexa-fit', 1000, LEADERBOARD_MONDAY, 'other');

    // When
    await api.whenViewing('hexa-fit', 'level');

    // Then
    api.thenLevelLeaderboardMatchesExactEntries('hexa-fit', 'level', [
      {
        rank: 1,
        playerAlias: 'ana',
        score: 600,
        achievedAt: LEADERBOARD_MONDAY,
      },
      {
        rank: 2,
        playerAlias: 'beto',
        score: 400,
        achievedAt: LEADERBOARD_MONDAY,
      },
    ]);
  });

  it('should_rank_by_the_sum_of_levels_when_a_level_game_has_no_level_id', async () => {
    // Given: Ana plays two levels, Beto only one but scores higher on it.
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenALevel('first', 'hexa-sort')
      .givenALevel('second', 'hexa-sort')
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenBestScore(
        'ana',
        'hexa-sort',
        TOP_SCORE + 300,
        LEADERBOARD_MONDAY,
        'first',
      )
      .givenBestScore(
        'ana',
        'hexa-sort',
        TOP_SCORE + 400,
        LEADERBOARD_TUESDAY,
        'second',
      )
      .givenBestScore(
        'beto',
        'hexa-sort',
        TOP_SCORE + 500,
        LEADERBOARD_MONDAY,
        'first',
      );

    // When
    await api.whenViewing('hexa-sort');

    // Then: Ana adds two levels (latest on Tuesday), Beto one (RN-34).
    api.thenGlobalSumBoardListsOwnPlayers([
      ['ana', 2 * TOP_SCORE + 700, LEADERBOARD_TUESDAY],
      ['beto', TOP_SCORE + 500, LEADERBOARD_MONDAY],
    ]);
  });

  it('should_break_a_sum_tie_by_the_latest_level_achieved_first_when_totals_match', async () => {
    // Given: both add up to the same total; Ana finished her last level earlier.
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('beto')
      .givenALevel('first', 'hexa-sort')
      .givenALevel('second', 'hexa-sort')
      .givenAPlayer('ana')
      .givenBestScore(
        'ana',
        'hexa-sort',
        TOP_SCORE + 250,
        LEADERBOARD_TUESDAY,
        'first',
      )
      .givenBestScore(
        'ana',
        'hexa-sort',
        TOP_SCORE + 250,
        LEADERBOARD_TUESDAY,
        'second',
      )
      .givenBestScore(
        'beto',
        'hexa-sort',
        TOP_SCORE + 200,
        LEADERBOARD_MONDAY,
        'first',
      )
      .givenBestScore(
        'beto',
        'hexa-sort',
        TOP_SCORE + 300,
        LEADERBOARD_WEDNESDAY,
        'second',
      );

    // When
    await api.whenViewing('hexa-sort');

    // Then: Ana reached the total first, so she goes first, Beto right after.
    api.thenSumTieRankedLeaderDirectlyAheadOfViewer(
      'ana',
      'beto',
      2 * TOP_SCORE + 500,
    );
  });

  it('should_return_me_null_when_the_player_has_no_score', async () => {
    // Given
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenALevel('level', 'hexa-sort')
      .givenAPlayer('other')
      .givenBestScore('other', 'hexa-sort', 100, LEADERBOARD_MONDAY, 'level');

    // When
    await api.whenViewing('hexa-sort', 'level');

    // Then
    api.thenMeIsNull();
  });

  it('should_return_at_most_50_entries_when_more_than_50_players_are_ranked', async () => {
    // Given: 51 players on a level of this test.
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenALevel('level', 'hexa-sort')
      .givenSequentialScoresOnLevel(
        'hexa-sort',
        'level',
        51,
        LEADERBOARD_MONDAY,
      );

    // When
    await api.whenViewing('hexa-sort', 'level');

    // Then: the top 50 (D-12), so the lowest score is left out.
    api.thenTopFiftyEntriesAreReturnedFromHighestToSecondLowest(51, 2);
  });

  it('should_return_400_when_a_level_id_is_sent_for_hexa_lines', async () => {
    // Given
    api = new LeaderboardE2eTestAPI()
      .givenAViewer('viewer')
      .givenALevel('level', 'hexa-sort');

    // When
    await api.whenViewing('hexa-lines', 'level');

    // Then
    api.thenItReturnsError(400, 'levelId is not allowed for this game');
  });

  it('should_return_400_when_the_level_id_is_not_a_uuid', async () => {
    // Given
    api = new LeaderboardE2eTestAPI().givenAViewer('viewer');

    // When
    await api.whenViewingRawLevelId('hexa-sort', 'level-1');

    // Then
    api.thenTheStatusIs(400);
  });

  it('should_return_404_when_the_level_id_is_unknown', async () => {
    // Given
    api = new LeaderboardE2eTestAPI().givenAViewer('viewer');

    // When
    await api.whenViewingRawLevelId('hexa-sort', UNKNOWN_LEADERBOARD_LEVEL);

    // Then
    api.thenItReturnsError(404, 'unknown levelId for this game');
  });
});
