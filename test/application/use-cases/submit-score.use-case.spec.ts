import { ScoreSubmissionTestAPI } from '../../builders/score-submission/score-submission-test-api';

describe('SubmitScoreUseCase', () => {
  it('should_record_and_return_the_rank_when_the_score_is_plausible', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI().givenTheScoreClaim({});

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api.thenTheScoreWasAccepted();
  });

  it('should_record_as_rejected_and_refuse_when_the_score_is_implausible', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI().givenTheScoreClaim({
      score: 99_999_999,
      moveCount: 1,
    });

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api.thenTheRejectedScoreWasRecorded('score above 2255 for 1 moves');
  });

  it('should_use_the_injected_policy_when_checking_a_score', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI()
      .givenEveryPolicyRejectsWith('rejected by the injected policy')
      .givenTheScoreClaim({});

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api.thenTheRejectedScoreWasRecorded('rejected by the injected policy');
  });

  it('should_return_the_previous_outcome_when_an_accepted_session_is_resent', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI()
      .givenAnAcceptedSubmissionAlreadyExists()
      .givenTheOriginalSubmissionWasMade()
      .givenTheScoreClaim({});

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api.thenTheScoreWasAccepted(true);
  });

  it('should_refuse_again_when_a_rejected_session_is_resent', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI()
      .givenARejectedSubmissionAlreadyExists()
      .givenTheOriginalSubmissionWasMade()
      .givenTheScoreClaim({ score: 99_999_999, moveCount: 1 });

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api.thenTheExistingRejectedScoreIsStillRejected();
  });

  it('should_reject_when_the_session_belongs_to_another_player', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI()
      .givenAnAcceptedSubmissionAlreadyExists('ana')
      .givenTheOriginalSubmissionWasMade()
      .givenTheCurrentPlayerIs('beto');

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api
      .thenTheSessionIsRejectedAs(
        'invalid',
        'sessionId was already used by another player',
      )
      .thenTheOriginalAcceptedSessionRemainsOwnedBy('ana');
  });

  it('should_reject_without_storing_when_the_level_belongs_to_another_game', async () => {
    // Given
    const api =
      new ScoreSubmissionTestAPI().givenTheClaimUsesALevelFromAnotherGame();

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api
      .thenTheSessionIsRejectedAs('invalid', 'unknown levelId for this game')
      .thenNoSubmissionWasStored();
  });

  it('should_reject_without_storing_when_the_claim_breaks_a_format_rule', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI()
      .givenAPublishedSortLevel('B')
      .givenTheScoreClaim({ hasLevel: true, level: 'B' });

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api
      .thenTheSessionIsRejectedAs(
        'invalid',
        'levelId must be null in hexa-lines',
      )
      .thenNoSubmissionWasStored();
  });

  describe('finishedAt time window', () => {
    it('should_reject_without_storing_when_the_date_is_past_the_clock_skew', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI().givenTheScoreFinishesAfter(
        301_000,
      );

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api
        .thenTheSessionIsRejectedAs(
          'invalid',
          'finishedAt must not be later than the server time',
        )
        .thenNoSubmissionWasStored();
    });

    it('should_accept_the_score_when_the_date_is_within_the_clock_skew', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI().givenTheScoreFinishesAfter(
        300_000,
      );

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted();
    });

    it('should_reject_without_storing_when_the_date_is_before_the_launch', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI().givenTheScoreFinishesAt(
        '2026-10-31T23:59:59.000Z',
      );

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api
        .thenTheSessionIsRejectedAs(
          'invalid',
          'finishedAt must not be before 2026-11-01T00:00:00.000Z',
        )
        .thenNoSubmissionWasStored();
    });

    it('should_accept_the_score_when_the_date_is_exactly_the_launch_time', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI().givenTheScoreFinishesAt(
        '2026-11-01T00:00:00.000Z',
      );

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted();
    });

    it('should_reject_without_storing_when_the_date_is_invalid', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI().givenTheScoreFinishesAt(
        '2026-W48-1',
      );

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api
        .thenTheSessionIsRejectedAs(
          'invalid',
          'finishedAt must be a valid date',
        )
        .thenNoSubmissionWasStored();
    });

    it('should_replay_an_accepted_session_when_the_retry_date_is_outside_the_window', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI()
        .givenAnAcceptedSubmissionAlreadyExists()
        .givenTheScoreFinishesAfter(24 * 60 * 60_000);

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted(true);
    });
  });

  it('should_answer_like_a_retry_when_a_concurrent_request_wins', async () => {
    // Given
    const api = new ScoreSubmissionTestAPI()
      .givenAConcurrentSubmissionAlreadyWon()
      .givenTheScoreClaim({});

    // When
    await api.whenTheScoreIsSubmitted();

    // Then
    api.thenTheScoreWasAccepted(true);
  });

  describe('board size', () => {
    it('should_check_the_free_cells_when_submitting_a_sort_score', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI()
        .givenAPublishedSortLevel('B', 3, 2)
        .givenThePolicyAcceptsBoardsWith(35)
        .givenTheScoreClaim({ gameId: 'hexa-sort', level: 'B' });

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted().thenThePolicyCheckedTheBoardSize(35);
    });

    it('should_check_a_merge_score_against_the_custom_size_when_a_board_is_configured', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI()
        .givenTheMergeBoardRadius(3)
        .givenThePolicyAcceptsBoardsWith(37)
        .givenTheScoreClaim({ gameId: 'hexa-merge' });

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted().thenThePolicyCheckedTheBoardSize(37);
    });

    it('should_check_a_merge_score_against_the_standard_board_when_none_is_configured', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI()
        .givenThePolicyAcceptsBoardsWith(19)
        .givenTheScoreClaim({ gameId: 'hexa-merge' });

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted().thenThePolicyCheckedTheBoardSize(19);
    });

    it('should_accept_a_score_above_the_standard_board_bound_when_radius_3_is_configured', async () => {
      // Given
      const api = new ScoreSubmissionTestAPI()
        .givenTheMergeBoardRadius(3)
        .givenTheScoreClaim({
          gameId: 'hexa-merge',
          score: 1700,
          moveCount: 10,
          durationMs: 60_000,
        });

      // When
      await api.whenTheScoreIsSubmitted();

      // Then
      api.thenTheScoreWasAccepted();
    });
  });
});
