import { PlayerProgressTestAPI } from '../../builders/player-progress/player-progress-test-api';

describe('PlayerProgress', () => {
  it('should_keep_the_higher_best_score_when_merging_an_endless_game', () => {
    // Given
    const progress = new PlayerProgressTestAPI()
      .givenTheServerHasTheBest(500)
      .givenTheDeviceHasTheBest(300);

    // When
    progress.whenTheProgressesMerge();

    // Then
    progress.thenTheBestScoreIsEitherWay(500);
  });

  it('should_keep_the_best_score_and_max_stars_per_level_when_merging', () => {
    // Given: each side is better in one value.
    const progress = new PlayerProgressTestAPI()
      .givenTheServerHasLevels({ level: 'A', bestScore: 1800, stars: 1 })
      .givenTheDeviceHasLevels({ level: 'A', bestScore: 900, stars: 3 });

    // When
    progress.whenTheProgressesMerge();

    // Then
    progress.thenTheLevelsAre({ level: 'A', bestScore: 1800, stars: 3 });
  });

  it('should_keep_the_higher_best_score_and_no_stars_when_merging_hexa_sort', () => {
    // Given (#123): Hexa Sort has no stars, so `null` must not become 0;
    // the device holds the better score, so the server's side cannot win.
    const progress = new PlayerProgressTestAPI().givenBothSidesHaveLevelsOf(
      'hexa-sort',
      { level: 'A', bestScore: 900, stars: null },
      { level: 'A', bestScore: 1800, stars: null },
    );

    // When
    progress.whenTheProgressesMerge();

    // Then
    progress.thenTheLevelsAre({ level: 'A', bestScore: 1800, stars: null });
  });

  it('should_contain_the_union_of_levels_when_merging', () => {
    // Given
    const progress = new PlayerProgressTestAPI()
      .givenTheServerHasLevels({ level: 'B', bestScore: 700, stars: 2 })
      .givenTheDeviceHasLevels({ level: 'A', bestScore: 400, stars: 1 });

    // When
    progress.whenTheProgressesMerge();

    // Then: sorted by level, whatever the input order.
    progress.thenTheLevelOrderIs('A', 'B');
  });

  it('should_give_the_same_result_when_merging_the_same_progress_twice', () => {
    // Given
    const progress = new PlayerProgressTestAPI()
      .givenTheServerHasLevels({ level: 'A', bestScore: 1800, stars: 1 })
      .givenTheDeviceHasLevels(
        { level: 'A', bestScore: 900, stars: 3 },
        { level: 'B', bestScore: 400, stars: 2 },
      );

    // When
    progress.whenTheProgressesMergeTwice();

    // Then
    progress.thenMergingAgainChangesNothing();
  });

  it('should_tell_when_two_progresses_hold_different_results', () => {
    // Given
    const progress = new PlayerProgressTestAPI()
      .givenTheServerHasLevels({ level: 'A', bestScore: 900, stars: 2 })
      .givenTheDeviceHasLevels({ level: 'A', bestScore: 900, stars: 3 });

    // When
    progress.whenTheProgressesAreCompared();

    // Then
    progress.thenTheyAreEqual(false);
  });

  it('should_reject_levels_when_the_game_is_endless', () => {
    // Given
    const progress = new PlayerProgressTestAPI().givenAnEndlessProgress({
      gameId: 'hexa-merge',
      bestScore: 10,
      levels: [{ level: 'A', bestScore: 1, stars: null }],
    });

    // When
    progress.whenItIsCreated();

    // Then
    progress.thenItIsRefusedWith('hexa-merge has no levels');
  });

  it('should_reject_a_best_score_when_the_game_has_levels', () => {
    // Given
    const progress = new PlayerProgressTestAPI().givenALevelProgress({
      gameId: 'hexa-fit',
      bestScore: 5,
      levels: [],
    });

    // When
    progress.whenItIsCreated();

    // Then
    progress.thenItIsRefused();
  });

  it('should_reject_stars_when_the_game_is_hexa_sort', () => {
    // Given
    const progress = new PlayerProgressTestAPI().givenALevelProgress({
      gameId: 'hexa-sort',
      bestScore: 0,
      levels: [{ level: 'A', bestScore: 100, stars: 2 }],
    });

    // When
    progress.whenItIsCreated();

    // Then
    progress.thenItIsRefusedWith('hexa-sort levels have no stars');
  });

  it.each([null, 0, 4, 1.5])(
    'should_reject_a_hexa_fit_level_without_stars_between_1_and_3 (%p)',
    (stars) => {
      // Given
      const progress = new PlayerProgressTestAPI().givenALevelProgress({
        levels: [{ level: 'A', bestScore: 100, stars }],
      });

      // When
      progress.whenItIsCreated();

      // Then
      progress.thenItIsRefused();
    },
  );

  it('should_reject_the_progress_when_a_level_appears_twice', () => {
    // Given
    const progress = new PlayerProgressTestAPI().givenALevelProgress({
      levels: [
        { level: 'A', bestScore: 100, stars: 1 },
        { level: 'A', bestScore: 200, stars: 2 },
      ],
    });

    // When
    progress.whenItIsCreated();

    // Then
    progress.thenItIsRefused();
  });

  it.each([-1, 2.5])(
    'should_reject_the_progress_when_a_score_is_not_a_whole_number_of_0_or_more (%p)',
    (bestScore) => {
      // Given
      const progress = new PlayerProgressTestAPI().givenAnEndlessProgress({
        gameId: 'hexa-lines',
        bestScore,
      });

      // When
      progress.whenItIsCreated();

      // Then
      progress.thenItIsRefused();
    },
  );

  it('should_refuse_to_merge_the_progress_of_two_games', () => {
    // Given
    const progress = new PlayerProgressTestAPI()
      .givenTheServerHasTheBest(1, 'hexa-lines')
      .givenTheDeviceHasTheBest(1, 'hexa-merge');

    // When
    progress.whenTheProgressesMerge();

    // Then
    progress.thenItIsRefused();
  });

  it('should_return_a_failure_naming_the_rule_when_progress_is_invalid', () => {
    // Given: an endless game cannot have levels (api-contracts §4).
    const progress = new PlayerProgressTestAPI().givenAnEndlessProgress({
      gameId: 'hexa-lines',
      bestScore: 10,
      levels: [{ level: 'A', bestScore: 5, stars: null }],
    });

    // When
    progress.whenEachIsParsed();

    // Then: a value, not an exception.
    progress.thenParsingFailsWith('hexa-lines has no levels');
  });

  it('should_return_the_progress_when_every_rule_holds', () => {
    // Given
    const progress = new PlayerProgressTestAPI().givenALevelProgress({
      gameId: 'hexa-fit',
      bestScore: 0,
      levels: [{ level: 'A', bestScore: 5, stars: 2 }],
    });

    // When
    progress.whenEachIsParsed();

    // Then
    progress.thenTheParsedLevelsAre({ level: 'A', bestScore: 5, stars: 2 });
  });

  it('should_reject_stars_when_the_level_game_awards_none', () => {
    // Given: every level game sends a level with 2 stars.
    const progress =
      new PlayerProgressTestAPI().givenEveryLevelGameSendsALevelWith(2);

    // When
    progress.whenEachIsParsed();

    // Then: the stars rule follows `awardsStars`; Hexa Fit awards stars and
    // Hexa Sort none.
    progress.thenTheAcceptanceIs({ 'hexa-fit': true, 'hexa-sort': false });
  });
});
