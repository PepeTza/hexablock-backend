import type { GameId } from '../../../src/domain/game/game-id';
import { SeedScopeTestAPI } from '../../builders/seed-scope/seed-scope-test-api';

describe('seedScopeOf', () => {
  it.each<GameId>(['hexa-lines', 'hexa-merge'])(
    'should_be_per_game_when_%s_is_endless',
    (gameId) => {
      // Given
      const game = new SeedScopeTestAPI().givenTheGame(gameId);

      // When
      game.whenItsSeedScopeIsAsked();

      // Then
      game.thenTheSeedIsPerGame();
    },
  );

  it('should_be_per_level_when_the_game_is_hexa_sort', () => {
    // Given
    const game = new SeedScopeTestAPI().givenTheGame('hexa-sort');

    // When
    game.whenItsSeedScopeIsAsked();

    // Then
    game.thenTheSeedIsPerLevel();
  });

  it('should_be_none_when_the_game_is_hexa_fit', () => {
    // Given
    const game = new SeedScopeTestAPI().givenTheGame('hexa-fit');

    // When
    game.whenItsSeedScopeIsAsked();

    // Then
    game.thenThereIsNoSeed();
  });
});

describe('DEFAULT_SEED_CONFIG', () => {
  it('should_be_random_when_nobody_configured_the_seed', () => {
    // Given
    const seed = new SeedScopeTestAPI();

    // When
    seed.whenNobodyConfiguredTheSeed();

    // Then: RN-05.
    seed.thenTheSeedIsRandom();
  });
});
