import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { DatabaseSchemaTestBuilder } from './builders/database-schema-test-builder';
import { testDatabaseUrl } from './test-database-url';

const TABLES = [
  'leaderboard_entries',
  'level_progress',
  'levels',
  'player_progress',
  'score_submissions',
  'seed_configs',
  'users',
];

const PARTIAL_UNIQUE_INDEXES = [
  'leaderboard_per_game',
  'leaderboard_per_level',
  'seed_config_per_game',
  'seed_config_per_level',
];

describe('Database schema (e2e)', () => {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl }),
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('should_create_every_table_of_the_data_model_when_migrations_are_applied', async () => {
    // Act
    const rows = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;

    // Assert
    expect(rows.map((row) => row.tablename)).toEqual(
      expect.arrayContaining(TABLES),
    );
  });

  it('should_create_the_four_partial_unique_indexes_when_migrations_are_applied', async () => {
    // Act
    const rows = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public' AND indexdef LIKE '%WHERE%'`;

    // Assert
    expect(rows.map((row) => row.indexname).sort()).toEqual(
      PARTIAL_UNIQUE_INDEXES,
    );
  });

  it('should_reject_a_second_endless_leaderboard_entry_when_the_player_already_has_one', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenAnEndlessScoreOn('hexa_lines');

    // Act
    schema.whenThePlayerScoresAgainOn('hexa_lines');

    // Assert
    await schema.thenItIsRejectedAsADuplicate();
  });

  it('should_reject_a_second_leaderboard_entry_when_the_player_already_has_one_on_that_level', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenAScoreOnLevel(0);

    // Act
    schema.whenThePlayerScoresOnLevel(0);

    // Assert
    await schema.thenItIsRejectedAsADuplicate();
  });

  it('should_accept_entries_of_the_same_player_when_they_are_on_different_levels', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenALevelPublishedByThePlayer()
      .givenAScoreOnLevel(0);

    // Act
    schema.whenThePlayerScoresOnLevel(1);

    // Assert
    await schema.thenThePlayerHasLeaderboardEntries(2);
  });

  it('should_reject_a_second_seed_config_when_the_endless_game_already_has_one', async () => {
    // Arrange: make sure Hexa Merge already has its one game-wide config.
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenTheSeedConfigOf('hexa_merge');

    // Act
    schema.whenAnotherSeedConfigIsAddedFor('hexa_merge');

    // Assert
    await schema.thenItIsRejectedAsADuplicate();
  });

  it('should_reject_a_second_seed_config_when_the_level_already_has_one', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenASeedConfigOnTheLevel();

    // Act
    schema.whenAnotherSeedConfigIsAddedOnTheLevel();

    // Assert
    await schema.thenItIsRejectedAsADuplicate();
  });

  it('should_refuse_to_delete_a_level_when_a_leaderboard_entry_references_it', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer()
      .givenAScoreOnLevel(0);

    // Act
    schema.whenTheLevelIsDeleted();

    // Assert
    await schema.thenItIsRejectedAsAForeignKeyViolation();
  });

  it('should_refuse_to_delete_a_user_when_they_published_a_level', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma)
      .givenAPlayer()
      .givenALevelPublishedByThePlayer();

    // Act
    schema.whenThePlayerIsDeleted();

    // Assert
    await schema.thenItIsRejectedAsAForeignKeyViolation();
  });

  it('should_store_the_game_id_with_hyphens_when_saving_hexa_lines', async () => {
    // Arrange
    const schema = new DatabaseSchemaTestBuilder(prisma).givenAPlayer();

    // Act
    schema.whenThePlayerSavesProgressOn('hexa_lines');

    // Assert
    await schema.thenTheStoredGameIdIs('hexa-lines');
  });
});
