import { LevelCatalogTestAPI } from '../../builders/level-catalog/level-catalog-test-api';

describe('ListLevelsUseCase', () => {
  it('should_return_the_next_levels_in_order_when_after_is_given', async () => {
    // Given
    const api = new LevelCatalogTestAPI()
      .givenStoredLevels('hexa-sort', 3, 1)
      .givenStoredLevels('hexa-fit', 1)
      .givenStoredLevels('hexa-sort', 2)
      .givenTheCatalogIsListedFor('hexa-sort', 1);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListedOrdersAre([2, 3]);
  });

  it('should_return_every_level_in_order_when_after_is_missing', async () => {
    // Given
    const api = new LevelCatalogTestAPI()
      .givenStoredLevels('hexa-sort', 3, 1)
      .givenStoredLevels('hexa-fit', 1)
      .givenStoredLevels('hexa-sort', 2)
      .givenTheCatalogIsListedFor('hexa-sort');

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListedOrdersAre([1, 2, 3]);
  });

  it.each(['hexa-lines', 'hexa-merge'] as const)(
    'should_reject_with_invalid_when_%s_has_no_levels',
    async (gameId) => {
      // Given
      const api = new LevelCatalogTestAPI()
        .givenStoredLevels('hexa-sort', 3, 1)
        .givenStoredLevels('hexa-fit', 1)
        .givenStoredLevels('hexa-sort', 2)
        .givenTheCatalogIsListedFor(gameId);

      // When
      await api.whenTheLevelsAreListed();

      // Then
      api.thenLevelOperationIsRejectedAs('invalid', 'this game has no levels');
    },
  );
});
