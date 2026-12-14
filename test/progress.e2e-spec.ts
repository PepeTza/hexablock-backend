import { ProgressE2eTestAPI } from './builders/progress-e2e/progress-e2e-test-api';
import {
  ProgressPayloadMother,
  type ProgressSyncPayload,
} from './builders/progress-e2e/progress-payload-mother';

describe('Progress (e2e)', () => {
  let api: ProgressE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_401_when_getting_progress_without_a_token', async () => {
    // Given
    api = new ProgressE2eTestAPI();

    // When
    await api.whenGettingProgressWithoutToken();

    // Then
    api.thenItReturnsUnauthorized();
  });

  it('should_return_an_empty_list_when_the_player_never_synced', async () => {
    // Given
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenListingProgressFor();

    // Then
    api.thenProgressListIsEmpty();
  });

  it('should_return_200_with_the_merged_progress_when_syncing_twice_with_different_bests', async () => {
    // Given: each device is better in one value of the same level.
    api = new ProgressE2eTestAPI()
      .givenAPlayer()
      .givenPlayerSyncedFitLevel(1800, 1);

    // When
    await api.whenSyncingFitLevel(900, 3);

    // Then
    api.thenMergedFitProgressIsStoredAndListed(1800, 3);
  });

  it('should_return_the_same_body_when_the_same_progress_is_sent_twice', async () => {
    // Given
    api = new ProgressE2eTestAPI()
      .givenAPlayer()
      .givenPlayerSyncedSortLevel(420);

    // When: a retry of the offline queue.
    await api.whenSyncingSortLevel(420);

    // Then: same result, including the date.
    api.thenRetryReturnedIdenticalSortBodyWithNullStars(420);
  });

  it('should_keep_progress_separate_when_another_player_lists_their_progress', async () => {
    // Given
    api = new ProgressE2eTestAPI()
      .givenAPlayer('ana')
      .givenAPlayer('beto')
      .givenPlayerSyncedEndless('hexa-lines', 900, 'ana');

    // When
    await api.whenListingProgressFor('beto');

    // Then
    api.thenProgressListIsEmpty();
  });

  it('should_keep_the_best_score_when_syncs_arrive_at_the_same_time', async () => {
    // Given: ten devices of one player sync different records at once.
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenSyncingConcurrentMergeScores([
      120, 950, 40, 700, 310, 880, 15, 600, 499, 730,
    ]);

    // Then: no sync overwrote a better one.
    api.thenAllConcurrentSyncsSucceededAndKeptBestScore('hexa-merge', 950);
  });

  it('should_return_400_when_the_body_game_id_does_not_match_the_path', async () => {
    // Given
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenSyncingPayload(
      'hexa-merge',
      ProgressPayloadMother.anEndlessProgress('hexa-lines', 10),
    );

    // Then
    api.thenItReturnsBadRequestWithMessage(
      'gameId in the body must match the path',
    );
  });

  it('should_return_400_when_a_level_id_is_unknown', async () => {
    // Given: a Hexa Sort level sent as a Hexa Fit one does not exist there.
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenSyncingFitLevel(100, 2, 'sort');

    // Then
    api.thenItReturnsBadRequestWithMessage('unknown levelId for this game');
  });

  it('should_return_400_when_stars_are_sent_for_a_hexa_sort_level', async () => {
    // Given
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenSyncingSortLevel(100, 2);

    // Then
    api.thenItReturnsBadRequestWithMessage('hexa-sort levels have no stars');
  });

  it('should_return_400_when_the_path_game_id_is_unknown', async () => {
    // Given
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenSyncingPayload(
      'hexa-2048',
      ProgressPayloadMother.anEndlessProgress('hexa-lines', 10),
    );

    // Then
    api.thenItReturnsBadRequestWithDetail('gameId', 'in');
  });

  it.each<[string, string, () => ProgressSyncPayload]>([
    [
      'bestScore',
      'hexa-lines',
      () =>
        ProgressPayloadMother.anEndlessProgress('hexa-lines', 2_147_483_648),
    ],
    [
      'levels.0.bestScore',
      'hexa-fit',
      () => ProgressPayloadMother.aFitLevelOverflowProgress(),
    ],
  ])(
    'should_return_400_with_details_when_%s_is_above_the_int4_ceiling',
    async (field, gameId, makePayload) => {
      // Given (#123): a bigger number would be a 500 from PostgreSQL.
      api = new ProgressE2eTestAPI().givenAPlayer();

      // When
      await api.whenSyncingPayload(gameId, makePayload());

      // Then
      api.thenItReturnsBadRequestWithDetail(field, 'max');
    },
  );

  it('should_return_400_with_details_when_a_level_field_is_malformed', async () => {
    // Given
    api = new ProgressE2eTestAPI().givenAPlayer();

    // When
    await api.whenSyncingPayload(
      'hexa-fit',
      ProgressPayloadMother.aMalformedLevelIdProgress(),
    );

    // Then
    api.thenItReturnsBadRequestWithDetail('levels.0.levelId', 'uuid');
  });
});
