import { PrismaScoreRepositoryTestAPI } from '../../builders/prisma-score-repository/prisma-score-repository-test-api';

describe('PrismaScoreRepository', () => {
  it('should_create_the_entry_when_the_player_has_none', async () => {
    // Given
    const scenario =
      new PrismaScoreRepositoryTestAPI().givenThePlayerHasNoEntry();

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenTheEntryAndSubmissionArePersisted();
  });

  it('should_update_the_entry_only_when_the_score_beats_the_best', async () => {
    // Given
    const scenario = new PrismaScoreRepositoryTestAPI()
      .givenAnExistingBest()
      .givenTheClaimScores(300, 700);

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenOnlyTheNewBestReplacesTheStoredEntry();
  });

  it('should_keep_the_first_achievement_when_the_score_ties', async () => {
    // Given
    const scenario = new PrismaScoreRepositoryTestAPI()
      .givenAnExistingBest()
      .givenTheClaimScores(500);

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenTheExistingBestAndTimeAreKept();
  });

  it('should_move_the_achievement_back_when_an_equal_score_finished_earlier', async () => {
    // Given
    const scenario = new PrismaScoreRepositoryTestAPI()
      .givenAnExistingBest()
      .givenTheClaimScores(500)
      .givenTheClaimFinishedEarlierThanTheBest();

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenOnlyTheBestTimeMovesEarlier();
  });

  it('should_rank_by_score_and_earliest_achievement_when_persisting_an_accepted_claim', async () => {
    // Given
    const scenario = new PrismaScoreRepositoryTestAPI()
      .givenAnExistingBest()
      .givenTheClaimScores(300);

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenRankUsesScoreAndTheFirstAchievementInTheSameTable();
  });

  it('should_lock_the_players_table_when_persisting_an_accepted_claim', async () => {
    // Given
    const scenario =
      new PrismaScoreRepositoryTestAPI().givenThePlayerHasNoEntry();

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenTheSubmissionIsStoredUnderThePlayersTableLock();
  });

  it('should_report_a_replay_when_an_accepted_session_id_is_already_stored', async () => {
    // Given
    const scenario =
      new PrismaScoreRepositoryTestAPI().givenTheSessionWasStoredAs('accepted');

    // When
    await scenario.whenRecordingTheAcceptedClaims();

    // Then
    scenario.thenTheAcceptedDuplicateIsReportedAsAReplay();
  });

  it('should_keep_the_original_submission_when_logging_a_duplicate_rejected_session', async () => {
    // Given
    const scenario =
      new PrismaScoreRepositoryTestAPI().givenTheSessionWasStoredAs('rejected');

    // When
    await scenario.whenRecordingTheRejectedClaim();

    // Then
    scenario.thenTheRejectedDuplicateLeavesTheOriginalSubmission();
  });

  it('should_report_the_current_outcome_when_finding_an_accepted_session', async () => {
    // Given
    const scenario = new PrismaScoreRepositoryTestAPI()
      .givenAnExistingBest()
      .givenTheSessionWasStoredAs('accepted');

    // When
    await scenario.whenLookingUpTheSession();

    // Then
    scenario.thenTheAcceptedSessionIncludesTheCurrentOutcome();
  });

  it('should_report_only_the_owner_when_finding_a_rejected_session', async () => {
    // Given
    const scenario =
      new PrismaScoreRepositoryTestAPI().givenTheSessionWasStoredAs('rejected');

    // When
    await scenario.whenLookingUpTheSession();

    // Then
    scenario.thenTheRejectedSessionIncludesOnlyItsOwnerAndStatus();
  });
});
