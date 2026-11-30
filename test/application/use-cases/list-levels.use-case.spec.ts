import type { GameId } from '../../../src/domain/game/game-id';
import {
  type LevelScenario,
  LevelTestBuilder,
} from '../../builders/level-test-builder';

/** A catalog with Hexa Sort levels stored out of order and one Hexa Fit level. */
function catalogWithMixedLevels(): LevelScenario {
  return new LevelTestBuilder()
    .givenPublishedLevels('hexa-sort', 3, 1)
    .givenPublishedLevels('hexa-fit', 1)
    .givenPublishedLevels('hexa-sort', 2)
    .build();
}

describe('ListLevelsUseCase', () => {
  it('should_return_the_levels_after_the_order_sorted_when_after_is_given', async () => {
    // Arrange
    const scenario = catalogWithMixedLevels();

    // Act
    const levels = await scenario.whenListing('hexa-sort', 1);

    // Assert
    expect(levels.map((found) => found.id)).toEqual([
      'hexa-sort-2',
      'hexa-sort-3',
    ]);
  });

  it('should_return_every_level_of_the_game_when_after_is_missing', async () => {
    // Arrange
    const scenario = catalogWithMixedLevels();

    // Act
    const levels = await scenario.whenListing('hexa-sort');

    // Assert
    expect(levels.map((found) => found.order)).toEqual([1, 2, 3]);
  });

  it.each<GameId>(['hexa-lines', 'hexa-merge'])(
    'should_reject_with_invalid_when_%s_has_no_levels',
    async (gameId) => {
      // Arrange
      const scenario = catalogWithMixedLevels();

      // Act
      const act = scenario.whenListing(gameId);

      // Assert
      await expect(act).rejects.toMatchObject({
        kind: 'invalid',
        message: 'this game has no levels',
      });
    },
  );
});
