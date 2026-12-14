import { ScoresE2eTestAPI } from './builders/scores-e2e/scores-e2e-test-api';

describe('Scores (e2e)', () => {
  let api: ScoresE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_401_when_submitting_without_a_token', async () => {
    // Given
    api = new ScoresE2eTestAPI();

    // When
    await api.whenSubmittingWithoutToken(100);

    // Then
    api.thenTheStatusIs(401);
  });

  it('should_return_201_with_the_rank_when_the_first_score_is_sent', async () => {
    // Given
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(420);

    // Then
    api.thenTheScoreWasAccepted({ personalBest: true, rank: 1 });
  });

  it('should_return_200_with_the_same_body_when_the_session_is_resent', async () => {
    // Given
    api = new ScoresE2eTestAPI()
      .givenAPlayer()
      .givenPlayerSubmittedSortScore(420, {}, 'player', true);

    // When: a retry of the offline queue.
    await api.whenResendingTheRememberedSession();

    // Then
    api.thenRetryReturnedIdenticalBodyAndKeptOneSubmission();
  });

  it('should_answer_no_personal_best_when_a_resent_session_was_beaten_since', async () => {
    // Given (#123): 420 was the best, then 900 replaced it.
    api = new ScoresE2eTestAPI()
      .givenAPlayer()
      .givenPlayerSubmittedSortScore(420, {}, 'player', true)
      .givenPlayerSubmittedSortScore(900);

    // When: the offline queue resends the first game.
    await api.whenResendingTheRememberedSession();

    // Then
    api.thenRetryReportedAcceptedWithoutPersonalBest();
  });

  it.each(['score', 'moveCount', 'durationMs'])(
    'should_return_400_with_details_when_%s_is_above_the_int4_ceiling',
    async (field) => {
      // Given (#123): a bigger number would be a 500 from PostgreSQL.
      api = new ScoresE2eTestAPI().givenAPlayer();

      // When
      await api.whenSubmittingSortScore(500, { [field]: 2_147_483_648 });

      // Then
      api.thenItReturnsBadRequestWithDetail(field, 'max');
    },
  );

  it('should_return_422_and_not_rank_when_the_score_is_implausible', async () => {
    // Given: far above the Hexa Sort bound for 10 moves (6786).
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(99_999);

    // Then: logged as rejected, with no leaderboard entry.
    api.thenTheImplausibleScoreWasRejectedAndNotRanked(
      'score above 6786 for 10 moves',
    );
  });

  it('should_return_400_when_an_endless_game_sends_a_level_id', async () => {
    // Given
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(100, { gameId: 'hexa-lines' });

    // Then
    api.thenItReturnsBadRequestWithMessage(
      'levelId must be null in hexa-lines',
    );
  });

  it('should_return_400_when_the_seed_is_outside_the_unsigned_32_bit_range', async () => {
    // Given (#127, api-contracts §5)
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(100, { seed: 4_294_967_296 });

    // Then: the request validation answers before the use case runs.
    api.thenItReturnsBadRequestWithMessage(
      'seed must not be greater than 4294967295',
    );
  });

  it('should_return_400_when_a_level_game_has_no_level_id', async () => {
    // Given
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(100, { levelId: null });

    // Then
    api.thenItReturnsBadRequestWithMessage('levelId is required in hexa-sort');
  });

  it('should_return_400_when_the_level_is_unknown', async () => {
    // Given: this run's Hexa Sort level sent as a Hexa Fit one.
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(100, { gameId: 'hexa-fit', seed: null });

    // Then
    api.thenItReturnsBadRequestWithMessage('unknown levelId for this game');
  });

  it('should_report_no_personal_best_when_the_score_is_lower', async () => {
    // Given
    api = new ScoresE2eTestAPI()
      .givenAPlayer()
      .givenPlayerSubmittedSortScore(800);

    // When
    await api.whenSubmittingSortScore(300);

    // Then
    api.thenTheScoreWasAccepted({ personalBest: false, rank: 1 });
  });

  it('should_rank_two_players_by_score_when_both_submit', async () => {
    // Given
    api = new ScoresE2eTestAPI()
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenPlayerSubmittedSortScore(500, {}, 'ana');

    // When
    await api.whenSecondPlayerBeatsFirstAndFirstSubmitsLower(
      'beto',
      700,
      'ana',
      100,
    );

    // Then: Beto passes Ana.
    api.thenSecondPlayerTookRankOneAndFirstDroppedToRankTwo();
  });

  it('should_return_400_when_finishedAt_is_in_the_future', async () => {
    // Given: a day ahead of the server, far past the clock skew.
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingWithFutureFinishedAt(500);

    // Then: it cannot win a tie, and nothing is ranked.
    api
      .thenItReturnsBadRequestWithMessage(
        'finishedAt must not be later than the server time',
      )
      .thenThePlayerHasNoLeaderboardEntries();
  });

  it('should_return_400_when_finishedAt_is_before_the_launch_date', async () => {
    // Given: an old date would win every tie against real games.
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingSortScore(500, {
      finishedAt: '2000-01-01T00:00:00Z',
    });

    // Then
    api.thenItReturnsBadRequestWithMessage(
      'finishedAt must not be before 2026-11-01T00:00:00.000Z',
    );
  });

  it.each(['2026-11-23T12:00:00', '2026-11-23 12:00:00'])(
    'should_return_400_with_details_when_finishedAt_has_no_time_offset (%s)',
    async (finishedAt) => {
      // Given (#129): without Z or an offset, the instant would be read in the server's time zone.
      api = new ScoresE2eTestAPI().givenAPlayer();

      // When
      await api.whenSubmittingSortScore(500, { finishedAt });

      // Then
      api
        .thenItReturnsBadRequestWithDetail('finishedAt', 'timeOffset')
        .thenThePlayerHasNoLeaderboardEntries();
    },
  );

  it.each([
    '2026-11-23T12:00:00Z',
    '2026-11-23T12:00:00z',
    '2026-11-23T07:00:00-05:00',
    '2026-11-23T07:00:00-0500',
  ])(
    'should_store_12_00_utc_when_finishedAt_names_that_instant (%s)',
    async (finishedAt) => {
      // Given: 07:00 at -05:00 is 12:00 UTC, with or without the colon.
      api = new ScoresE2eTestAPI().givenAPlayer();

      // When
      await api.whenSubmittingSortScore(500, { finishedAt });

      // Then
      api
        .thenTheStatusIs(201)
        .thenTheStoredAchievedAtIs('2026-11-23T12:00:00Z');
    },
  );

  it('should_rank_first_when_an_equal_score_that_finished_earlier_arrives_later', async () => {
    // Given: Ana's game of 22:00 arrives first; then Beto ties at 21:00.
    api = new ScoresE2eTestAPI()
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenPlayerSubmittedSortScore(
        500,
        { finishedAt: '2026-11-23T22:00:00Z' },
        'ana',
      )
      .givenPlayerSubmittedSortScore(
        500,
        { finishedAt: '2026-11-23T21:00:00Z' },
        'beto',
      );

    // When: Ana's queued game of 20:00, with the same score, arrives last.
    await api.whenSubmittingSortScore(
      500,
      { finishedAt: '2026-11-23T20:00:00Z' },
      'ana',
    );

    // Then: the tie goes to whoever finished first (RN-43), not to arrival order.
    api.thenTieBrokeToRankOneWithoutPersonalBestAt('2026-11-23T20:00:00Z');
  });

  it('should_keep_the_best_score_when_scores_arrive_at_the_same_time', async () => {
    // Given: ten games of one player reach the server at once.
    api = new ScoresE2eTestAPI().givenAPlayer();

    // When
    await api.whenSubmittingConcurrentSortScores([
      120, 950, 40, 700, 310, 880, 15, 600, 499, 730,
    ]);

    // Then: one entry, holding the best score.
    api.thenAllConcurrentSubmissionsSucceededWithSingleBestScore(950);
  });

  it('should_return_429_when_exceeding_30_submissions_in_a_minute', async () => {
    // Given
    api = new ScoresE2eTestAPI()
      .givenAPlayer()
      .givenPlayerExhaustedTheScoreRateLimit();

    // When
    await api.whenSubmittingOneMoreScoreOverTheLimit();

    // Then (#123): the header and body of api-contracts §1.
    api.thenItReturnsRateLimitedContractResponse();
  });

  it('should_not_block_another_player_when_one_player_hits_429', async () => {
    // Given: the limit counts per player, not per IP (both share one here).
    api = new ScoresE2eTestAPI()
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenPlayerExhaustedTheScoreRateLimit('ana', true);

    // When
    await api.whenSubmittingSortScore(700, {}, 'beto');

    // Then
    api.thenTheStatusIs(201);
  });
});
