import {
  DatabaseSchemaConnection,
  DatabaseSchemaTestAPI,
} from './builders/database-schema/database-schema-test-api';

describe('Database schema (e2e)', () => {
  const db = new DatabaseSchemaConnection();

  afterAll(async () => {
    await db.close();
  });

  it('should_create_every_table_of_the_data_model_when_migrations_are_applied', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db);

    // When
    await api.whenMigrationsAreInspected();

    // Then
    api.thenEveryDataModelTableExists();
  });

  it('should_create_the_four_partial_unique_indexes_when_migrations_are_applied', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db);

    // When
    await api.whenMigrationsAreInspected();

    // Then
    api.thenTheFourPartialUniqueIndexesExist();
  });

  it('should_restrict_deletes_on_every_foreign_key_when_migrations_are_applied', async () => {
    // Given (#123): a referenced row can never be deleted, nor cascade away.
    const api = new DatabaseSchemaTestAPI(db);

    // When
    await api.whenMigrationsAreInspected();

    // Then
    api.thenEveryForeignKeyRestrictsDeletes();
  });

  it('should_reject_a_second_endless_leaderboard_entry_when_the_player_already_has_one', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenAnEndlessScoreOn('hexa_lines');

    // When
    await api.whenThePlayerScoresAgainOn('hexa_lines');

    // Then
    api.thenItIsRejectedAsADuplicate();
  });

  it('should_reject_a_second_leaderboard_entry_when_the_player_already_has_one_on_that_level', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenAScoreOnLevel(0);

    // When
    await api.whenThePlayerScoresOnLevel(0);

    // Then
    api.thenItIsRejectedAsADuplicate();
  });

  it('should_accept_entries_of_the_same_player_when_they_are_on_different_levels', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenALevelPublishedByThePlayer()
      .givenAScoreOnLevel(0);

    // When
    await api.whenThePlayerScoresOnLevel(1);

    // Then
    api.thenThePlayerHasLeaderboardEntries(2);
  });

  it('should_reject_a_second_seed_config_when_the_endless_game_already_has_one', async () => {
    // Given: make sure Hexa Merge already has its one game-wide config.
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenTheSeedConfigOf('hexa_merge');

    // When
    await api.whenAnotherSeedConfigIsAddedFor('hexa_merge');

    // Then
    api.thenItIsRejectedAsADuplicate();
  });

  it('should_reject_a_second_seed_config_when_the_level_already_has_one', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenASeedConfigOnTheLevel();

    // When
    await api.whenAnotherSeedConfigIsAddedOnTheLevel();

    // Then
    api.thenItIsRejectedAsADuplicate();
  });

  it('should_refuse_to_delete_a_level_when_a_leaderboard_entry_references_it', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenAScoreOnLevel(0);

    // When
    await api.whenTheLevelIsDeleted();

    // Then
    api.thenItIsRejectedAsAForeignKeyViolation();
  });

  it('should_refuse_to_delete_a_user_when_they_published_a_level', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer();

    // When
    await api.whenThePlayerIsDeleted();

    // Then
    api.thenItIsRejectedAsAForeignKeyViolation();
  });

  it('should_store_the_game_id_with_hyphens_when_saving_hexa_lines', async () => {
    // Given
    const api = new DatabaseSchemaTestAPI(db).givenAPlayer();

    // When
    await api.whenThePlayerSavesProgressOn('hexa_lines');

    // Then
    api.thenTheStoredGameIdIs('hexa-lines');
  });
});
