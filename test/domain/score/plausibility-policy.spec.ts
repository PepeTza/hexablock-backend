import type { GameId } from '../../../src/domain/game/game-id';
import { PlausibilityTestAPI } from '../../builders/plausibility/plausibility-test-api';

describe('PlausibilityPolicies', () => {
  // The exact maximum of each game for 10 moves.
  it.each<[GameId, number]>([
    ['hexa-lines', 73_175],
    ['hexa-merge', 980],
    ['hexa-sort', 6786],
    ['hexa-fit', 1000],
  ])(
    'should_accept_when_the_score_is_within_the_bound_of_each_game (%s at %p)',
    (gameId, score) => {
      // Given
      const policy = new PlausibilityTestAPI().givenAClaim({ gameId, score });

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenItIsAccepted();
    },
  );

  it('should_reject_when_the_score_exceeds_the_lines_bound', () => {
    // Given
    const policy = new PlausibilityTestAPI().givenAClaim({
      gameId: 'hexa-lines',
      score: 73_176,
    });

    // When
    policy.whenThePolicyChecksIt();

    // Then
    policy.thenItIsRejectedBecause('score above 73175 for 10 moves');
  });

  it('should_reject_when_the_score_exceeds_the_merge_bound', () => {
    // Given
    const policy = new PlausibilityTestAPI().givenAClaim({
      gameId: 'hexa-merge',
      score: 981,
    });

    // When
    policy.whenThePolicyChecksIt();

    // Then
    policy.thenItIsRejectedBecause('score above 980 for 10 moves');
  });

  it('should_reject_when_the_score_exceeds_the_sort_bound', () => {
    // Given: C = 9·(19 + 10) = 261 chips, so at most 26 goals per cascade.
    const policy = new PlausibilityTestAPI().givenAClaim({
      gameId: 'hexa-sort',
      score: 6787,
    });

    // When
    policy.whenThePolicyChecksIt();

    // Then
    policy.thenItIsRejectedBecause('score above 6786 for 10 moves');
  });

  // C = 9·(19 + 1) = 180 chips and at most 18 goals per cascade, because
  // every goal removes at least 10 chips (RN-23).
  it.each<[number, string | null]>([
    [3240, null],
    [3241, 'score above 3240 for 1 moves'],
  ])(
    'should_bound_sort_by_chips_per_goal_when_the_game_is_one_move (score %p)',
    (score, verdict) => {
      // Given
      const policy = new PlausibilityTestAPI().givenAClaim({
        gameId: 'hexa-sort',
        score,
        moveCount: 1,
      });

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );

  // For 3 moves both bounds give 3762 (198·19 and 171·22); from 4 moves on
  // the chip bound is the looser one (207·20 = 4140 > 3933).
  it.each<[number, number, string | null]>([
    [3762, 3, null],
    [3763, 3, 'score above 3762 for 3 moves'],
    [4140, 4, null],
  ])(
    'should_meet_the_old_sort_bound_at_three_moves_and_pass_it_after (score %p in %p moves)',
    (score, moveCount, verdict) => {
      // Given
      const policy = new PlausibilityTestAPI().givenAClaim({
        gameId: 'hexa-sort',
        score,
        moveCount,
      });

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );

  it('should_reject_when_a_fit_score_is_above_1000', () => {
    // Given
    const policy = new PlausibilityTestAPI().givenAClaim({
      gameId: 'hexa-fit',
      score: 1001,
    });

    // When
    policy.whenThePolicyChecksIt();

    // Then
    policy.thenItIsRejectedBecause('score above 1000 for 10 moves');
  });

  // 10 moves need at least 1000 ms: 100 ms each.
  it.each<[number, string | null]>([
    [999, 'under 100 ms per move'],
    [1000, null],
  ])(
    'should_reject_when_moves_are_faster_than_the_minimum_time (%p ms)',
    (durationMs, verdict) => {
      // Given
      const policy = new PlausibilityTestAPI().givenAClaim({
        gameId: 'hexa-merge',
        score: 0,
        moveCount: 10,
        durationMs,
      });

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );

  it.each<[GameId, number, string | null]>([
    ['hexa-fit', 100, 'score above 0 for 0 moves'],
    ['hexa-lines', 0, null],
  ])(
    'should_reject_when_the_score_is_positive_with_zero_moves (%s scoring %p)',
    (gameId, score, verdict) => {
      // Given
      const policy = new PlausibilityTestAPI().givenAClaim({
        gameId,
        score,
        moveCount: 0,
        durationMs: 0,
      });

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );

  it.each<[number, string | null]>([
    [1700, null],
    [1701, 'score above 1700 for 10 moves'],
  ])(
    'should_bound_a_merge_score_by_its_board_when_the_board_has_radius_3',
    (score, verdict) => {
      // Given: radius 3 is 37 cells, so 10 moves reach 4·(37·10 + 55) = 1700.
      const policy = new PlausibilityTestAPI()
        .givenAClaim({ gameId: 'hexa-merge', score })
        .givenABoardOf(37);

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );

  it.each<[number, string | null]>([
    [17_766, null],
    [17_767, 'score above 17766 for 10 moves'],
  ])(
    'should_accept_a_sort_score_above_the_radius_2_bound_when_the_level_board_has_radius_3',
    (score, verdict) => {
      // Given: 37 cells give C = 9·(37 + 10) = 423 and 423·42 = 17766, far
      // above the 6786 of a radius-2 board.
      const policy = new PlausibilityTestAPI()
        .givenAClaim({ gameId: 'hexa-sort', score })
        .givenABoardOf(37);

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );

  it.each<[number, string | null]>([
    [5832, null],
    [5833, 'score above 5832 for 10 moves'],
  ])(
    'should_lower_the_sort_bound_when_the_level_has_fewer_cells',
    (score, verdict) => {
      // Given: two blocked cells leave 17, so C = 9·27 = 243 and 243·24 = 5832.
      const policy = new PlausibilityTestAPI()
        .givenAClaim({ gameId: 'hexa-sort', score })
        .givenABoardOf(17);

      // When
      policy.whenThePolicyChecksIt();

      // Then
      policy.thenTheVerdictIs(verdict);
    },
  );
});
