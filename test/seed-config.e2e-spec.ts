import { SeedConfigE2eTestAPI } from './builders/seed-config-e2e/seed-config-e2e-test-api';
import {
  FIXED_SEED_RULE,
  RANDOM_SEED_RULE,
  type SeedConfigPayload,
} from './builders/seed-config-e2e/seed-config-payload-mother';

describe('Seed config (e2e)', () => {
  let api: SeedConfigE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_the_default_random_with_null_updated_at_when_never_configured', async () => {
    // Given: start from no Merge config.
    api = new SeedConfigE2eTestAPI()
      .givenAnAnonymousCaller()
      .givenNoGameWideConfigFor('hexa_merge');

    // When: public, no token.
    await api.whenReadingSeedConfig('hexa-merge');

    // Then
    api.thenItReturnsDefaultRandomWithNullUpdatedAt('hexa-merge');
  });

  it('should_list_sort_levels_in_order_when_reading_their_config_or_default', async () => {
    // Given: inserted backwards, so the order must come from the query.
    api = new SeedConfigE2eTestAPI()
      .givenAnAnonymousCaller()
      .givenConfiguredAndUnconfiguredSortLevelsInsertedBackwards();

    // When
    await api.whenReadingSeedConfig('hexa-sort');

    // Then
    api.thenSortLevelsAreListedInOrderWithConfigOrDefault();
  });

  it.each([
    ['hexa-fit, which has no seed', 'hexa-fit'],
    ['an unknown game', 'tetris'],
  ])('should_return_400_when_reading_%s', async (_case, gameId) => {
    // Given
    api = new SeedConfigE2eTestAPI().givenAnAnonymousCaller();

    // When
    await api.whenReadingSeedConfig(gameId);

    // Then
    api.thenTheStatusIs(400);
  });

  it('should_create_then_update_the_game_config_and_record_the_admin_when_an_admin_puts_it', async () => {
    // Given: start from no Lines config.
    api = new SeedConfigE2eTestAPI()
      .givenAnAdmin()
      .givenNoGameWideConfigFor('hexa_lines');

    // When
    await api.whenCreatingThenUpdatingLinesSeedConfig(4_294_967_295);

    // Then
    api.thenTheGameConfigWasCreatedUpdatedAndRecordedForTheAdmin(4_294_967_295);
  });

  it('should_return_only_the_changed_level_when_an_admin_puts_a_sort_level', async () => {
    // Given
    api = new SeedConfigE2eTestAPI()
      .givenAnAdmin()
      .givenAnUnconfiguredSortLevel();

    // When
    await api.whenPuttingSeedConfigOnTheSortLevel(7);

    // Then
    api.thenOnlyTheChangedSortLevelIsReturned(7);
  });

  it('should_keep_one_row_when_two_admins_save_the_same_level_at_once', async () => {
    // Given: straight on the adapter, so saves overlap in the database.
    api = new SeedConfigE2eTestAPI()
      .givenAnAdmin()
      .givenAnUnconfiguredSortLevel();

    // When
    await api.whenEightSavesOverlapOnTheSameSortLevel();

    // Then
    api.thenAllConcurrentSavesSucceededAndKeptOneRow();
  });

  it('should_return_401_when_putting_without_a_token', async () => {
    // Given
    api = new SeedConfigE2eTestAPI().givenAnAnonymousCaller();

    // When
    await api.whenPuttingSeedConfig('hexa-lines', { mode: 'random' });

    // Then
    api.thenTheStatusIs(401);
  });

  it('should_return_403_when_a_player_puts_a_config', async () => {
    // Given
    api = new SeedConfigE2eTestAPI().givenAPlayer();

    // When
    await api.whenPuttingSeedConfig('hexa-lines', { mode: 'random' });

    // Then
    api.thenTheStatusIs(403);
  });

  it('should_report_an_unknown_mode_once_when_putting_a_config', async () => {
    // Given
    api = new SeedConfigE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPuttingSeedConfig('hexa-lines', { mode: 'FIXED' });

    // Then
    api.thenItReportsUnknownModeOnce();
  });

  it('should_return_404_when_the_sort_level_is_unknown', async () => {
    // Given
    api = new SeedConfigE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPuttingSeedConfig(
      'hexa-sort?levelId=9c4e0000-0000-4000-8000-00000000dead',
      { mode: 'random' },
    );

    // Then
    api.thenTheStatusIs(404);
  });

  it.each<[string, SeedConfigPayload, string]>([
    ['random has a value', { mode: 'random', value: 3 }, RANDOM_SEED_RULE],
    ['fixed has no value', { mode: 'fixed' }, FIXED_SEED_RULE],
    ['the value is negative', { mode: 'fixed', value: -1 }, FIXED_SEED_RULE],
    ['the value is a decimal', { mode: 'fixed', value: 1.5 }, FIXED_SEED_RULE],
    [
      'the value is over 32 bits',
      { mode: 'fixed', value: 2 ** 32 },
      FIXED_SEED_RULE,
    ],
  ])(
    'should_return_400_with_the_seed_rule_when_%s',
    async (_case, body, message) => {
      // Given
      api = new SeedConfigE2eTestAPI().givenAnAdmin();

      // When
      await api.whenPuttingSeedConfig('hexa-lines', body);

      // Then
      api.thenItReturnsBadRequestWithSeedRule(message);
    },
  );

  it.each<[string, string, SeedConfigPayload]>([
    ['the mode is unknown', 'hexa-lines', { mode: 'daily' }],
    ['hexa-sort has no levelId', 'hexa-sort', { mode: 'random' }],
    ['the levelId is not a uuid', 'hexa-sort?levelId=abc', { mode: 'random' }],
    [
      'hexa-merge has a levelId',
      'hexa-merge?levelId=9c4e0000-0000-4000-8000-000000000001',
      { mode: 'random' },
    ],
    ['the game is hexa-fit', 'hexa-fit', { mode: 'random' }],
  ])('should_return_400_when_%s', async (_case, path, body) => {
    // Given
    api = new SeedConfigE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPuttingSeedConfig(path, body);

    // Then
    api.thenTheStatusIs(400);
  });
});
