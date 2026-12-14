import { PrismaLevelRepositoryTestAPI } from '../../builders/prisma-level-repository/prisma-level-repository-test-api';

describe('PrismaLevelRepository', () => {
  it('should_return_only_the_existing_ids_when_levels_are_filtered_by_game', async () => {
    // Given
    const api = new PrismaLevelRepositoryTestAPI().givenASortLevel();

    // When
    await api.whenTheExistingSortLevelsAreRead();

    // Then
    api.thenOnlyThePublishedSortLevelIsReturned();
  });

  it('should_return_the_spec_when_the_level_belongs_to_the_game', async () => {
    // Given
    const api = new PrismaLevelRepositoryTestAPI()
      .givenASortLevel()
      .givenTheGame('hexa-sort');

    // When
    await api.whenTheLevelSpecIsRead();

    // Then
    api.thenTheSortSpecIsReturned();
  });

  it('should_return_null_when_the_level_belongs_to_another_game', async () => {
    // Given
    const api = new PrismaLevelRepositoryTestAPI()
      .givenASortLevel()
      .givenTheGame('hexa-fit');

    // When
    await api.whenTheLevelSpecIsRead();

    // Then
    api.thenNoSpecIsReturned();
  });
});
