import { PrismaProgressRepositoryTestAPI } from '../../builders/prisma-progress-repository/prisma-progress-repository-test-api';

describe('PrismaProgressRepository', () => {
  it('should_not_write_when_the_merged_progress_did_not_change', async () => {
    // Given
    const scenario = new PrismaProgressRepositoryTestAPI()
      .givenProgressIsStoredFor('hexa-fit')
      .givenTheDeviceReportsAResult(900, 1);

    // When
    await scenario.whenThePlayerSyncsProgress();

    // Then
    scenario.thenTheOriginalProgressAndSaveTimeAreKept();
  });

  it('should_take_the_lock_before_reading_when_the_player_syncs_progress', async () => {
    // Given
    const scenario =
      new PrismaProgressRepositoryTestAPI().givenProgressIsStoredFor(
        'hexa-fit',
      );

    // When
    await scenario.whenThePlayerSyncsProgress();

    // Then
    scenario.thenTheStoredProgressWasReadUnderItsLock();
  });

  it('should_write_the_game_row_and_only_the_improved_levels_when_the_progress_changed', async () => {
    // Given
    const scenario = new PrismaProgressRepositoryTestAPI()
      .givenProgressIsStoredFor('hexa-fit')
      .givenTheDeviceReportsAResult(900, 3);

    // When
    await scenario.whenThePlayerSyncsProgress();

    // Then
    scenario.thenOnlyTheImprovedLevelAndItsGameDateArePersisted();
  });

  it('should_group_levels_by_their_game_when_reading_all_progress', async () => {
    // Given
    const scenario =
      new PrismaProgressRepositoryTestAPI().givenProgressIsStoredFor(
        'hexa-lines',
        'hexa-fit',
      );

    // When
    await scenario.whenAllProgressIsRead();

    // Then
    scenario.thenEachLevelIsListedOnlyUnderItsOwnGame();
  });
});
