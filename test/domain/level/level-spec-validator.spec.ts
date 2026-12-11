import type { GameId } from '../../../src/domain/game/game-id';
import { LevelSpecValidatorsTestAPI } from '../../builders/level-spec-validators/level-spec-validators-test-api';

describe('LevelSpecValidators', () => {
  it('should_find_the_validator_when_game_and_version_match', () => {
    // Given
    const validators = new LevelSpecValidatorsTestAPI().givenAValidatorFor(
      'hexa-sort',
      1,
    );

    // When
    validators.whenLookingFor('hexa-sort', 1);

    // Then
    validators.thenItFindsTheValidatorFor('hexa-sort', 1);
  });

  it.each<{ case: string; gameId: GameId; schemaVersion: number }>([
    { case: 'another version', gameId: 'hexa-sort', schemaVersion: 2 },
    { case: 'another game', gameId: 'hexa-fit', schemaVersion: 1 },
  ])(
    'should_return_undefined_when_the_version_is_unknown: $case',
    ({ gameId, schemaVersion }) => {
      // Given
      const validators = new LevelSpecValidatorsTestAPI().givenAValidatorFor(
        'hexa-sort',
        1,
      );

      // When
      validators.whenLookingFor(gameId, schemaVersion);

      // Then
      validators.thenNothingIsFound();
    },
  );

  it('should_reject_two_validators_when_they_share_game_and_version', () => {
    // Given
    const validators = new LevelSpecValidatorsTestAPI()
      .givenAValidatorFor('hexa-sort', 1)
      .givenAValidatorFor('hexa-sort', 1);

    // When
    validators.whenTheValidatorsAreRegistered();

    // Then
    validators.thenTheRegistryIsRefusedWith(
      'Two level spec validators for hexa-sort@1',
    );
  });
});
