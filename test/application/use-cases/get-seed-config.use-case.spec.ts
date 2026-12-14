import { SeedSettingsTestAPI } from '../../builders/seed-settings/seed-settings-test-api';

describe('GetSeedConfigUseCase', () => {
  it('should_return_the_default_random_config_when_never_configured', async () => {
    // Given
    const api = new SeedSettingsTestAPI().givenGameToRead('hexa-merge');

    // When
    await api.whenTheSeedConfigIsRead();

    // Then
    api.thenTheDefaultRandomConfigIsReturned();
  });

  it('should_return_the_stored_config_when_the_game_was_configured', async () => {
    // Given
    const api = new SeedSettingsTestAPI()
      .givenGameToRead('hexa-lines')
      .givenStoredGameConfig('hexa-lines', 'fixed', 42);

    // When
    await api.whenTheSeedConfigIsRead();

    // Then
    api.thenTheStoredGameConfigIsReturned(42);
  });

  it('should_list_each_sort_level_with_its_config_or_the_default_when_reading', async () => {
    // Given
    const api = new SeedSettingsTestAPI()
      .givenGameToRead('hexa-sort')
      .givenAStoredLevelConfig('hexa-sort', 'A', 'fixed', 7)
      .givenAnUnconfiguredLevel('hexa-sort', 'B');

    // When
    await api.whenTheSeedConfigIsRead();

    // Then
    api.thenTheLevelConfigsAreReturned();
  });

  it('should_reject_with_invalid_when_the_game_has_no_seed', async () => {
    // Given
    const api = new SeedSettingsTestAPI().givenGameToRead('hexa-fit');

    // When
    await api.whenTheSeedConfigIsRead();

    // Then
    api.thenTheConfigIsRejectedAs('invalid', 'this game has no seed');
  });
});
