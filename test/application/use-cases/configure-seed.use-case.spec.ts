import { SeedSettingsTestAPI } from '../../builders/seed-settings/seed-settings-test-api';

describe('ConfigureSeedUseCase', () => {
  it('should_save_the_game_config_and_admin_when_the_scope_is_per_game', async () => {
    // Given
    const api = new SeedSettingsTestAPI().givenGameToConfigure(
      'hexa-lines',
      'fixed',
      42,
    );

    // When
    await api.whenTheAdminConfiguresTheSeed();

    // Then
    api.thenTheGameConfigWasSaved('fixed', 42);
  });

  it('should_save_and_return_only_the_target_level_when_configuring_sort', async () => {
    // Given
    const api = new SeedSettingsTestAPI()
      .givenPublishedLevel('hexa-sort', 'A')
      .givenLevelToConfigure('hexa-sort', 'A', 'random');

    // When
    await api.whenTheAdminConfiguresTheSeed();

    // Then
    api.thenTheLevelConfigWasSaved('A');
  });

  it.each([
    [
      'sort_needs_a_level_id',
      'hexa-sort',
      null,
      'invalid',
      'levelId is required for this game',
    ],
    [
      'merge_does_not_accept_a_level_id',
      'hexa-merge',
      'A',
      'invalid',
      'levelId is not allowed for this game',
    ],
    ['fit_has_no_seed', 'hexa-fit', null, 'invalid', 'this game has no seed'],
    [
      'the_level_is_unknown',
      'hexa-sort',
      'unknown',
      'not_found',
      'unknown levelId for this game',
    ],
  ] as const)(
    'should_reject_without_saving_when_%s',
    async (_case, gameId, levelId, kind, message) => {
      // Given
      const api = new SeedSettingsTestAPI().givenConfigTarget(
        gameId,
        levelId,
        'fixed',
        42,
      );

      // When
      await api.whenTheAdminConfiguresTheSeed();

      // Then
      api.thenTheConfigIsRejectedAs(kind, message);
    },
  );
});
