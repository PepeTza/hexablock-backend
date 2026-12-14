import { ProgressTestAPI } from '../../builders/progress-sync/progress-test-api';

describe('SyncProgressUseCase', () => {
  it('should_store_the_incoming_progress_when_the_game_was_never_synced', async () => {
    // Given
    const api = new ProgressTestAPI().givenAnIncomingEndlessProgress(
      'hexa-lines',
      300,
    );

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api.thenTheIncomingScoreIsStored('hexa-lines', 300);
  });

  it('should_merge_with_the_stored_progress_when_it_exists', async () => {
    // Given
    const api = new ProgressTestAPI()
      .givenPublishedLevel('hexa-fit', 'A')
      .givenStoredLevelProgress('hexa-fit', 'A', 1800, 1)
      .givenAnIncomingLevelProgress('hexa-fit', 'A', 900, 3);

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api.thenTheStoredLevelResultIsMerged('A', 1800, 3);
  });

  it('should_reject_without_storing_when_a_level_has_not_been_published', async () => {
    // Given
    const api = new ProgressTestAPI()
      .givenPublishedLevel('hexa-fit', 'A')
      .givenPublishedLevel('hexa-sort', 'B')
      .givenAnIncomingLevelProgress('hexa-fit', 'C', 100, 2);

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenSyncIsRejectedAs('invalid', 'unknown levelId for this game')
      .thenNoProgressWasStored();
  });

  it('should_reject_without_storing_when_a_level_belongs_to_another_game', async () => {
    // Given
    const api = new ProgressTestAPI()
      .givenPublishedLevel('hexa-sort', 'B')
      .givenAnIncomingLevelProgress('hexa-fit', 'B', 100, 2);

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenSyncIsRejectedAs('invalid', 'unknown levelId for this game')
      .thenNoProgressWasStored();
  });

  it('should_reject_without_storing_when_body_game_id_differs_from_the_path', async () => {
    // Given
    const api = new ProgressTestAPI()
      .givenTheSyncPathIs('hexa-merge')
      .givenAnIncomingEndlessProgress('hexa-lines', 1);

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenSyncIsRejectedAs('invalid', 'gameId in the body must match the path')
      .thenNoProgressWasStored();
  });

  it('should_reject_without_storing_when_the_progress_breaks_a_domain_rule', async () => {
    // Given
    const api = new ProgressTestAPI()
      .givenPublishedLevel('hexa-sort', 'B')
      .givenAnIncomingLevelProgress('hexa-sort', 'B', 100, 2);

    // When
    await api.whenTheProgressIsSynced();

    // Then
    api
      .thenSyncIsRejectedAs('invalid', 'hexa-sort levels have no stars')
      .thenNoProgressWasStored();
  });
});
