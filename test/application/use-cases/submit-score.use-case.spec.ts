import { ApplicationError } from '../../../src/application/errors/application-error';
import { UNKNOWN_LEVEL_MESSAGE } from '../../../src/application/errors/progress-messages';
import {
  IMPLAUSIBLE_SCORE_MESSAGE,
  SESSION_TAKEN_MESSAGE,
} from '../../../src/application/errors/score-messages';
import { SCORE_TIME_WINDOW } from '../../../src/domain/score/score-time-window';
import { ScoreClaimMother } from '../../builders/score-claim-mother';
import {
  ACCEPTED_OUTCOME,
  SERVER_NOW,
  ScoreTestBuilder,
} from '../../builders/score-test-builder';

const ANA = 'user-ana';
const BETO = 'user-beto';
const SESSION = 'e3d1c2b4-0000-4000-8000-000000000001';
const SORT_LEVEL = '0b000000-0000-4000-8000-00000000000b';

describe('SubmitScoreUseCase', () => {
  it('should_record_and_return_the_rank_when_the_score_is_plausible', async () => {
    // Arrange
    const scenario = new ScoreTestBuilder().build();

    // Act
    const result = await scenario.whenSubmitting(
      ANA,
      SESSION,
      ScoreClaimMother.plausible(),
    );

    // Assert
    expect(result).toEqual({ outcome: ACCEPTED_OUTCOME, replayed: false });
    expect(scenario.storedStatusOf(SESSION)).toBe('accepted');
  });

  it('should_record_as_rejected_and_throw_422_when_implausible', async () => {
    // Arrange: far above the Hexa Lines bound for one move.
    const scenario = new ScoreTestBuilder().build();
    const claim = ScoreClaimMother.implausible();

    // Act
    const act = scenario.whenSubmitting(ANA, SESSION, claim);

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('unprocessable', IMPLAUSIBLE_SCORE_MESSAGE),
    );
    expect(scenario.storedStatusOf(SESSION)).toBe('rejected');
    expect(scenario.rejectedReasons()).toEqual([
      'score above 2255 for 1 moves',
    ]);
  });

  it('should_use_the_injected_policy_when_checking_a_score', async () => {
    // Arrange: a plausible claim, but the injected policy rejects it.
    const scenario = new ScoreTestBuilder()
      .givenEveryPolicyRejectsWith('rejected by the injected policy')
      .build();

    // Act
    const act = scenario.whenSubmitting(
      ANA,
      SESSION,
      ScoreClaimMother.plausible(),
    );

    // Assert: the use case asks the policy it was given (DIP).
    await expect(act).rejects.toEqual(
      new ApplicationError('unprocessable', IMPLAUSIBLE_SCORE_MESSAGE),
    );
    expect(scenario.rejectedReasons()).toEqual([
      'rejected by the injected policy',
    ]);
  });

  it('should_return_replayed_when_the_session_was_already_accepted', async () => {
    // Arrange
    const scenario = new ScoreTestBuilder().build();
    const claim = ScoreClaimMother.plausible();
    await scenario.whenSubmitting(ANA, SESSION, claim);

    // Act
    const retry = await scenario.whenSubmitting(ANA, SESSION, claim);

    // Assert
    expect(retry).toEqual({ outcome: ACCEPTED_OUTCOME, replayed: true });
  });

  it('should_throw_422_again_when_a_rejected_session_is_resent', async () => {
    // Arrange
    const scenario = new ScoreTestBuilder().build();
    const claim = ScoreClaimMother.implausible();
    await scenario.whenSubmitting(ANA, SESSION, claim).catch(() => undefined);

    // Act
    const retry = scenario.whenSubmitting(ANA, SESSION, claim);

    // Assert
    await expect(retry).rejects.toEqual(
      new ApplicationError('unprocessable', IMPLAUSIBLE_SCORE_MESSAGE),
    );
  });

  it('should_throw_400_when_the_session_belongs_to_another_player', async () => {
    // Arrange
    const scenario = new ScoreTestBuilder().build();
    await scenario.whenSubmitting(ANA, SESSION, ScoreClaimMother.plausible());

    // Act
    const act = scenario.whenSubmitting(
      BETO,
      SESSION,
      ScoreClaimMother.plausible(),
    );

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('invalid', SESSION_TAKEN_MESSAGE),
    );
  });

  it('should_throw_400_when_the_level_is_unknown', async () => {
    // Arrange: a Hexa Sort level sent as a Hexa Fit one.
    const scenario = new ScoreTestBuilder()
      .givenPublishedLevel('hexa-sort', SORT_LEVEL)
      .build();
    const claim = ScoreClaimMother.plausible({
      gameId: 'hexa-fit',
      levelId: SORT_LEVEL,
      seed: null,
      score: 500,
    });

    // Act
    const act = scenario.whenSubmitting(ANA, SESSION, claim);

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('invalid', UNKNOWN_LEVEL_MESSAGE),
    );
    expect(scenario.storedSessionCount()).toBe(0);
  });

  it('should_throw_400_when_the_claim_breaks_a_format_rule', async () => {
    // Arrange
    const scenario = new ScoreTestBuilder()
      .givenPublishedLevel('hexa-sort', SORT_LEVEL)
      .build();

    // Act
    const act = scenario.whenSubmitting(
      ANA,
      SESSION,
      ScoreClaimMother.plausible({ levelId: SORT_LEVEL }),
    );

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('invalid', 'levelId must be null in hexa-lines'),
    );
  });

  describe('finishedAt window (issue #46)', () => {
    const { clockSkewMs, earliest } = SCORE_TIME_WINDOW;

    it('should_throw_400_when_finishedAt_is_later_than_the_clock_skew', async () => {
      // Arrange: one second past the five minutes a phone clock may be ahead.
      const scenario = new ScoreTestBuilder().givenNow(SERVER_NOW).build();
      const finishedAt = new Date(SERVER_NOW.getTime() + clockSkewMs + 1000);

      // Act
      const act = scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ finishedAt }),
      );

      // Assert
      await expect(act).rejects.toEqual(
        new ApplicationError(
          'invalid',
          'finishedAt must not be later than the server time',
        ),
      );
      expect(scenario.storedSessionCount()).toBe(0);
    });

    it('should_accept_the_score_when_finishedAt_is_within_the_clock_skew', async () => {
      // Arrange: a phone clock exactly five minutes ahead.
      const scenario = new ScoreTestBuilder().givenNow(SERVER_NOW).build();
      const finishedAt = new Date(SERVER_NOW.getTime() + clockSkewMs);

      // Act
      const result = await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ finishedAt }),
      );

      // Assert
      expect(result).toEqual({ outcome: ACCEPTED_OUTCOME, replayed: false });
      expect(scenario.storedStatusOf(SESSION)).toBe('accepted');
    });

    it('should_throw_400_when_finishedAt_is_before_the_earliest_date', async () => {
      // Arrange: one second before the launch date, so it cannot win a tie.
      const scenario = new ScoreTestBuilder().build();
      const finishedAt = new Date(earliest.getTime() - 1000);

      // Act
      const act = scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ finishedAt }),
      );

      // Assert
      await expect(act).rejects.toEqual(
        new ApplicationError(
          'invalid',
          'finishedAt must not be before 2026-11-01T00:00:00.000Z',
        ),
      );
      expect(scenario.storedSessionCount()).toBe(0);
    });

    it('should_accept_the_score_when_finishedAt_is_exactly_the_earliest_date', async () => {
      // Arrange: a game that finished at the very launch instant.
      const scenario = new ScoreTestBuilder().build();

      // Act
      const result = await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ finishedAt: earliest }),
      );

      // Assert
      expect(result).toEqual({ outcome: ACCEPTED_OUTCOME, replayed: false });
    });

    it('should_throw_400_when_finishedAt_is_not_a_valid_date', async () => {
      // Arrange: an ISO week date passes the DTO but is an Invalid Date.
      const scenario = new ScoreTestBuilder().build();
      const finishedAt = new Date('2026-W48-1');

      // Act
      const act = scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ finishedAt }),
      );

      // Assert
      await expect(act).rejects.toEqual(
        new ApplicationError('invalid', 'finishedAt must be a valid date'),
      );
      expect(scenario.storedSessionCount()).toBe(0);
    });

    it('should_replay_the_accepted_outcome_when_a_stored_session_is_resent_outside_the_window', async () => {
      // Arrange: the session was accepted; the queue resends it with a date
      // the window would reject (CU-13 A4 is answered first).
      const scenario = new ScoreTestBuilder()
        .givenAnAcceptedSession(ANA, SESSION)
        .build();
      const tomorrow = new Date(SERVER_NOW.getTime() + 24 * 60 * 60_000);

      // Act
      const result = await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ finishedAt: tomorrow }),
      );

      // Assert
      expect(result).toEqual({ outcome: ACCEPTED_OUTCOME, replayed: true });
    });
  });

  it('should_answer_like_a_retry_when_a_concurrent_request_stored_the_session_first', async () => {
    // Arrange
    const winnerOutcome = { personalBest: false, rank: 9 };
    const scenario = new ScoreTestBuilder()
      .givenARaceLostTo({
        userId: ANA,
        status: 'accepted',
        outcome: winnerOutcome,
      })
      .build();

    // Act
    const result = await scenario.whenSubmitting(
      ANA,
      SESSION,
      ScoreClaimMother.plausible(),
    );

    // Assert
    expect(result).toEqual({ outcome: winnerOutcome, replayed: true });
  });

  describe('board size (#47)', () => {
    it('should_check_a_sort_score_against_the_free_cells_of_its_level', async () => {
      // Arrange: radius 3 (37 cells) with 2 blocked cells leaves 35.
      const scenario = new ScoreTestBuilder()
        .givenAPublishedSortLevelOf(SORT_LEVEL, 3, 2)
        .givenEveryPolicyRecordsTheBoard()
        .build();

      // Act
      await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({
          gameId: 'hexa-sort',
          levelId: SORT_LEVEL,
        }),
      );

      // Assert
      expect(scenario.checkedBoardCells()).toEqual([35]);
    });

    it('should_check_a_merge_score_against_the_configured_board', async () => {
      // Arrange
      const scenario = new ScoreTestBuilder()
        .givenTheMergeBoardRadius(3)
        .givenEveryPolicyRecordsTheBoard()
        .build();

      // Act
      await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ gameId: 'hexa-merge' }),
      );

      // Assert
      expect(scenario.checkedBoardCells()).toEqual([37]);
    });

    it('should_check_a_merge_score_against_the_radius_2_board_when_none_is_configured', async () => {
      // Arrange
      const scenario = new ScoreTestBuilder()
        .givenEveryPolicyRecordsTheBoard()
        .build();

      // Act
      await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({ gameId: 'hexa-merge' }),
      );

      // Assert
      expect(scenario.checkedBoardCells()).toEqual([19]);
    });

    it('should_accept_a_merge_score_above_the_radius_2_bound_when_the_admin_configured_radius_3', async () => {
      // Arrange: 1700 is the radius-3 bound for 10 moves; radius 2 allows 980.
      const scenario = new ScoreTestBuilder()
        .givenTheMergeBoardRadius(3)
        .build();

      // Act
      const result = await scenario.whenSubmitting(
        ANA,
        SESSION,
        ScoreClaimMother.plausible({
          gameId: 'hexa-merge',
          score: 1700,
          moveCount: 10,
          durationMs: 60_000,
        }),
      );

      // Assert
      expect(result).toEqual({ outcome: ACCEPTED_OUTCOME, replayed: false });
    });
  });
});
