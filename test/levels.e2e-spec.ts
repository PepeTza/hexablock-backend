import {
  LevelPublishPayloadMother,
  type LevelPublishPayload,
} from './builders/levels-e2e/level-publish-payload-mother';
import { LevelsE2eTestAPI } from './builders/levels-e2e/levels-e2e-test-api';

describe('Levels (e2e)', () => {
  let api: LevelsE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_201_with_the_level_and_store_its_seed_when_an_admin_publishes', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aValidSortPublishBody(),
    );

    // Then
    api.thenTheSortLevelWasPublishedWithFixedSeed(4294967295n);
  });

  it('should_store_a_random_seed_without_value_when_the_mode_is_random', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aRandomSortPublishBody(),
    );

    // Then
    api.thenTheSortLevelWasPublishedWithRandomSeed();
  });

  it('should_return_401_when_publishing_without_a_token', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAnAnonymousCaller();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aValidSortPublishBody(),
    );

    // Then
    api.thenTheStatusIs(401);
  });

  it('should_return_403_when_a_player_publishes', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAPlayer();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aValidSortPublishBody(),
    );

    // Then
    api.thenItReturnsError(403, 'insufficient role');
  });

  it.each<[string, string, () => LevelPublishPayload]>([
    [
      'an endless game',
      'hexa-lines',
      () => LevelPublishPayloadMother.aValidSortPublishBody(),
    ],
    [
      'a missing seedConfig',
      'hexa-sort',
      () => LevelPublishPayloadMother.aSortBodyWithoutSeedConfig(),
    ],
    [
      'a random seed with a value',
      'hexa-sort',
      () =>
        LevelPublishPayloadMother.aValidSortPublishBody({
          seedConfig: { mode: 'random', value: 3 },
        }),
    ],
    [
      'a seed above 32 bits',
      'hexa-sort',
      () =>
        LevelPublishPayloadMother.aValidSortPublishBody({
          seedConfig: { mode: 'fixed', value: 4_294_967_296 },
        }),
    ],
    [
      'an unknown body field',
      'hexa-sort',
      () => LevelPublishPayloadMother.aValidSortPublishBody({ theme: 'dark' }),
    ],
    [
      'a null seedConfig',
      'hexa-sort',
      () =>
        LevelPublishPayloadMother.aValidSortPublishBody({ seedConfig: null }),
    ],
    [
      'an empty array seedConfig',
      'hexa-sort',
      () => LevelPublishPayloadMother.aValidSortPublishBody({ seedConfig: [] }),
    ],
    [
      'an array seedConfig',
      'hexa-sort',
      () =>
        LevelPublishPayloadMother.aValidSortPublishBody({
          seedConfig: [{ mode: 'fixed', value: 1 }],
        }),
    ],
    [
      'a null seedConfig for hexa-fit',
      'hexa-fit',
      () => LevelPublishPayloadMother.aFitBodyWithNullSeedConfig(),
    ],
    [
      'a non-object spec',
      'hexa-sort',
      () => LevelPublishPayloadMother.aValidSortPublishBody({ spec: [1] }),
    ],
  ])(
    'should_return_400_when_the_body_has_%s',
    async (_case, gameId, makeBody) => {
      // Given
      api = new LevelsE2eTestAPI().givenAnAdmin();

      // When
      await api.whenPublishing(gameId, makeBody());

      // Then
      api.thenTheStatusIs(400);
    },
  );

  it('should_return_422_naming_the_field_when_the_spec_breaks_a_rule', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aSortBodyWithBlockedCellOutsideBoard(),
    );

    // Then
    api.thenItReturnsError(422, 'spec.blocked[0] is outside the board');
  });

  it('should_return_422_when_two_neighbouring_stacks_share_their_top_colour', async () => {
    // Given (#120): the board would start unstable.
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aSortBodyWithUnstableNeighbouringStacks(),
    );

    // Then
    api.thenItReturnsError(
      422,
      'spec.initialStacks[1] has the same top colour as its neighbour spec.initialStacks[0]',
    );
  });

  it('should_return_422_when_the_schema_version_is_0', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-sort',
      LevelPublishPayloadMother.aValidSortPublishBody({ schemaVersion: 0 }),
    );

    // Then
    api.thenItReturnsError(
      422,
      'schemaVersion 0 is not supported for this game',
    );
  });

  it('should_publish_a_hexa_fit_level_when_its_spec_is_valid', async () => {
    // Given: Hexa Fit has no seed configuration, so none is sent.
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-fit',
      LevelPublishPayloadMother.aValidFitPublishBody(),
    );

    // Then
    api.thenTheFitLevelWasPublished();
  });

  it('should_return_422_naming_the_field_when_a_hexa_fit_spec_breaks_a_rule', async () => {
    // Given: rule 4, three stars not above two stars.
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishing(
      'hexa-fit',
      LevelPublishPayloadMother.aFitBodyWithInvalidStarThresholds(),
    );

    // Then
    api
      .thenItReturnsError(
        422,
        'spec.starThresholds.threeStars must be greater than twoStars',
      )
      .thenNoLevelWasStoredForTheAdmin();
  });

  it('should_assign_distinct_consecutive_orders_when_admins_publish_at_once', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPublishingFiveSortLevelsConcurrently();

    // Then
    api.thenAllFiveReceivedDistinctConsecutiveOrders();
  });

  it('should_list_the_levels_after_an_order_sorted_when_requesting_without_a_token', async () => {
    // Given: three levels published in a row get consecutive orders.
    api = new LevelsE2eTestAPI().givenPublishedSortLevels(3);

    // When
    await api.whenListingSortLevelsAfterTheFirstPublished();

    // Then
    api.thenItListsTheRemainingPublishedLevelsInOrder();
  });

  it('should_return_every_level_when_after_is_missing', async () => {
    // Given
    api = new LevelsE2eTestAPI().givenPublishedSortLevels(1);

    // When
    await api.whenListing('/api/v1/levels/hexa-sort');

    // Then
    api.thenItListsThePublishedLevelSortedByOrder();
  });

  it.each([
    ['a decimal after', '/api/v1/levels/hexa-sort?after=1.5'],
    ['a text after', '/api/v1/levels/hexa-sort?after=abc'],
    ['a negative after', '/api/v1/levels/hexa-sort?after=-1'],
    ['an after beyond an int', '/api/v1/levels/hexa-sort?after=3000000000'],
    ['an endless game', '/api/v1/levels/hexa-merge'],
    ['an unknown game', '/api/v1/levels/tetris'],
  ])('should_return_400_when_listing_with_%s', async (_case, url) => {
    // Given
    api = new LevelsE2eTestAPI();

    // When
    await api.whenListing(url);

    // Then
    api.thenTheStatusIs(400);
  });
});
