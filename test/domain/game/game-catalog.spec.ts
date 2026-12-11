import type { GameId } from '../../../src/domain/game/game-id';
import { GameCatalogTestAPI } from '../../builders/game-catalog/game-catalog-test-api';

describe('Game catalog', () => {
  describe('isGameId', () => {
    it.each<GameId>(['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'])(
      'should_accept_the_value_when_it_is_the_game_%s',
      (gameId) => {
        // Given
        const catalog = new GameCatalogTestAPI().givenAValueFromOutside(gameId);

        // When
        catalog.whenAskedIfItIsAGame();

        // Then
        catalog.thenTheAnswerIs(true);
      },
    );

    it.each<[string, unknown]>([
      ['an_unknown_game_name', 'hexa-2048'],
      ['not_text', 1],
    ])('should_reject_the_value_when_it_is_%s', (_case, value) => {
      // Given
      const catalog = new GameCatalogTestAPI().givenAValueFromOutside(value);

      // When
      catalog.whenAskedIfItIsAGame();

      // Then
      catalog.thenTheAnswerIs(false);
    });
  });

  describe('isLevelGame', () => {
    it.each<[GameId, boolean]>([
      ['hexa-fit', true],
      ['hexa-sort', true],
      ['hexa-lines', false],
      ['hexa-merge', false],
    ])(
      'should_tell_level_games_from_endless_games_when_the_game_is_%s',
      (gameId, playedByLevels) => {
        // Given
        const catalog = new GameCatalogTestAPI().givenTheGame(gameId);

        // When
        catalog.whenAskedIfItIsPlayedByLevels();

        // Then
        catalog.thenTheAnswerIs(playedByLevels);
      },
    );
  });

  describe('levelsUseSeed', () => {
    // Hexa Sort levels draw their tray from a seed; Hexa Fit has none.
    it.each<[GameId, boolean]>([
      ['hexa-lines', false],
      ['hexa-fit', false],
      ['hexa-sort', true],
      ['hexa-merge', false],
    ])(
      'should_use_a_seed_for_levels_only_when_a_level_game_uses_one_for_%s',
      (gameId, usesSeed) => {
        // Given
        const catalog = new GameCatalogTestAPI().givenTheGame(gameId);

        // When
        catalog.whenAskedIfItsLevelsUseASeed();

        // Then
        catalog.thenTheAnswerIs(usesSeed);
      },
    );
  });
});
