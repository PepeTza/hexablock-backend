import { ApplicationError } from '../../../src/application/errors/application-error';
import {
  GAME_ID_MISMATCH_MESSAGE,
  UNKNOWN_LEVEL_MESSAGE,
} from '../../../src/application/errors/progress-messages';
import { PlayerProgressMother } from '../../builders/player-progress-mother';
import { ProgressTestBuilder } from '../../builders/progress-test-builder';

const LEVEL_A = '0a000000-0000-4000-8000-00000000000a';
const LEVEL_B = '0b000000-0000-4000-8000-00000000000b';

/** The catalogue of every test: LEVEL_A is a Hexa Fit level, LEVEL_B a Hexa Sort one. */
function givenTheCatalogue(): ProgressTestBuilder {
  return new ProgressTestBuilder()
    .givenPublishedLevel('hexa-fit', LEVEL_A)
    .givenPublishedLevel('hexa-sort', LEVEL_B);
}

describe('SyncProgressUseCase', () => {
  it('should_store_the_incoming_progress_when_the_game_was_never_synced', async () => {
    // Arrange
    const scenario = givenTheCatalogue().build();

    // Act
    const result = await scenario.whenSyncing(
      'hexa-lines',
      PlayerProgressMother.withBestScore('hexa-lines', 300),
    );

    // Assert
    expect(result.progress.bestScore).toBe(300);
    expect(scenario.storedProgressOf('hexa-lines')?.bestScore).toBe(300);
  });

  it('should_merge_with_the_stored_progress_when_it_exists', async () => {
    // Arrange
    const scenario = givenTheCatalogue()
      .givenStoredProgress(
        PlayerProgressMother.stored(
          PlayerProgressMother.withLevel('hexa-fit', LEVEL_A, {
            bestScore: 1800,
            stars: 1,
          }),
        ),
      )
      .build();

    // Act
    const result = await scenario.whenSyncing(
      'hexa-fit',
      PlayerProgressMother.withLevel('hexa-fit', LEVEL_A, {
        bestScore: 900,
        stars: 3,
      }),
    );

    // Assert
    expect(result.progress.levels).toEqual([
      { levelId: LEVEL_A, bestScore: 1800, stars: 3 },
    ]);
  });

  it.each([
    ['does not exist', 'ffffffff-0000-4000-8000-00000000000f'],
    ['belongs to another game', LEVEL_B],
  ])('should_throw_invalid_when_a_level_%s', async (_case, levelId) => {
    // Arrange
    const scenario = givenTheCatalogue().build();

    // Act
    const act = scenario.whenSyncing(
      'hexa-fit',
      PlayerProgressMother.withLevel('hexa-fit', levelId, {
        bestScore: 100,
        stars: 2,
      }),
    );

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('invalid', UNKNOWN_LEVEL_MESSAGE),
    );
    expect(scenario.storedCount()).toBe(0);
  });

  it('should_throw_invalid_when_the_body_game_id_does_not_match_the_path', async () => {
    // Arrange
    const scenario = givenTheCatalogue().build();

    // Act
    const act = scenario.whenSyncing(
      'hexa-merge',
      PlayerProgressMother.withBestScore('hexa-lines', 1),
    );

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('invalid', GAME_ID_MISMATCH_MESSAGE),
    );
  });

  it('should_throw_invalid_with_the_entity_message_when_a_rule_is_broken', async () => {
    // Arrange
    const scenario = givenTheCatalogue().build();

    // Act
    const act = scenario.whenSyncing(
      'hexa-sort',
      PlayerProgressMother.withLevel('hexa-sort', LEVEL_B, {
        bestScore: 100,
        stars: 2,
      }),
    );

    // Assert
    await expect(act).rejects.toEqual(
      new ApplicationError('invalid', 'hexa-sort levels have no stars'),
    );
  });
});
