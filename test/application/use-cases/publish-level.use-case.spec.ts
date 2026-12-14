import { LevelCatalogTestAPI } from '../../builders/level-catalog/level-catalog-test-api';

describe('PublishLevelUseCase', () => {
  it('should_publish_with_the_next_order_when_the_spec_is_valid', async () => {
    // Given
    const api = new LevelCatalogTestAPI()
      .givenStoredLevels('hexa-sort', 1)
      .givenTheAdminWillPublishFor('hexa-sort', 'present');

    // When
    await api.whenTheLevelIsPublished();

    // Then
    api.thenTheLevelWasPublishedAtTheNextOrder(2);
  });

  it.each(['hexa-lines', 'hexa-merge'] as const)(
    'should_reject_without_publishing_when_%s_has_no_levels',
    async (gameId) => {
      // Given
      const api = new LevelCatalogTestAPI().givenTheAdminWillPublishFor(
        gameId,
        'absent',
      );

      // When
      await api.whenTheLevelIsPublished();

      // Then
      api
        .thenLevelOperationIsRejectedAs('invalid', 'this game has no levels')
        .thenNoLevelWasPublished();
    },
  );

  it('should_reject_without_publishing_when_sort_has_no_seed_config', async () => {
    // Given
    const api = new LevelCatalogTestAPI().givenTheAdminWillPublishFor(
      'hexa-sort',
      'absent',
    );

    // When
    await api.whenTheLevelIsPublished();

    // Then
    api
      .thenLevelOperationIsRejectedAs(
        'invalid',
        'seedConfig is required for this game',
      )
      .thenNoLevelWasPublished();
  });

  it('should_reject_without_publishing_when_fit_has_a_seed_config', async () => {
    // Given
    const api = new LevelCatalogTestAPI()
      .givenSchemaIsSupportedFor('hexa-fit')
      .givenTheAdminWillPublishFor('hexa-fit', 'present');

    // When
    await api.whenTheLevelIsPublished();

    // Then
    api
      .thenLevelOperationIsRejectedAs(
        'invalid',
        'seedConfig is not allowed for this game',
      )
      .thenNoLevelWasPublished();
  });

  it('should_reject_without_publishing_when_the_schema_version_is_unknown', async () => {
    // Given
    const api = new LevelCatalogTestAPI().givenTheAdminWillPublishFor(
      'hexa-fit',
      'absent',
    );

    // When
    await api.whenTheLevelIsPublished();

    // Then
    api
      .thenLevelOperationIsRejectedAs(
        'unprocessable',
        'schemaVersion 1 is not supported for this game',
      )
      .thenNoLevelWasPublished();
  });

  it('should_report_every_invalid_field_without_publishing_when_the_spec_breaks_rules', async () => {
    // Given
    const api = new LevelCatalogTestAPI().givenTheSpecHasViolations(
      'hexa-sort',
      [
        { field: 'spec.goals', issue: 'must be an integer from 1 to 99' },
        { field: 'spec.blocked[0]', issue: 'is outside the board' },
      ],
    );

    // When
    await api.whenTheLevelIsPublished();

    // Then
    api
      .thenLevelOperationIsRejectedAs(
        'unprocessable',
        'spec.goals must be an integer from 1 to 99; spec.blocked[0] is outside the board',
      )
      .thenNoLevelWasPublished();
  });
});
